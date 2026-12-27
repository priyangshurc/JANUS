// Assemble portable editions from the same production assets. The native host
// and its dependencies come from the desktop build, never its profile or saves.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, renameSync, utimesSync, writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'

if (process.platform !== 'win32') throw Error('Release packaging uses the Windows tar utility.')
const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, 'releases')
const scratch = join(root, '.local/packcheck')
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
assert.match(version, /^\d+\.\d+\.\d+$/)
for (const folder of [out, scratch, join(root, '.local/tmp')]) {
  mkdirSync(folder, {recursive:true})
  assert.equal(realpathSync(folder), resolve(folder), 'Linked output directory')
}
process.env.TEMP = process.env.TMP = process.env.TMPDIR = join(root, '.local/tmp')
process.env.PLAYWRIGHT_BROWSERS_PATH = join(root, '.local/browsers')
const job = mkdtempSync(join(scratch, 'check-'))
const port = 4197
const origin = 'http://127.0.0.1:' + port
const tar = (cwd, args) => execFileSync(join(process.env.WINDIR, 'System32/tar.exe'), args,
  { cwd, windowsHide:true, encoding:'utf8', timeout:30000 })
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const verify = process.argv.includes('--verify')
const common = ['LICENSE', 'THIRD_PARTY_NOTICES.md',
  ...['ibm-plex-mono.txt','inter.txt','lucide-react.txt','react.txt','space-grotesk.txt',
    'three.txt','vite-core.md','webview2.txt'].map(f => 'licenses/' + f)]
const host = ['JANUS.exe','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll',
  'WebView2Loader.dll','WebView2-LICENSE.txt']
const assets = ['index.html']
for (const entry of readdirSync(join(root, 'dist/assets'), {withFileTypes:true})) {
  assert(entry.isFile() && /^[\w-]+-[\w-]{8}\.(js|css|svg|woff2?)$/.test(entry.name),
    'Unexpected build asset. Inspect the production output before packaging ' + entry.name)
  assets.push('assets/' + entry.name)
}
assert(assets.some(a => a.startsWith('assets/worker-')), 'Worker bundle missing')
const launch = ['START_JANUS.bat','START_JANUS.ps1','scripts/launch.mjs']

function notes(native) {
  const lines = native ? [
    'Windows x64 with .NET Framework 4.8 and Microsoft Edge WebView2 Runtime.',
    'Extract the entire ZIP to a writable folder and open JANUS.exe.',
    'This is an unsigned portable app. Keep app and the DLLs beside JANUS.exe.',
    'Saves stay in UserData. Downloads go to UserData\\Exports.',
  ] : [
    'Requires Node.js 22.12+ and a modern browser. Extract the entire ZIP.',
    'On Windows double-click START_JANUS.bat. Keep the terminal open.',
    'Or run node scripts/launch.mjs and visit http://127.0.0.1:4173/.',
    'Press Ctrl+C in the terminal to stop. Saves belong to the browser profile and port.',
  ]
  return ['JANUS ' + version, 'One World. Infinite Possibilities.', '', ...lines, '',
    'Open Experiment Lab and run The Fuel Crisis with its defaults.',
    'Compare three universes after 30 shared days and 180 more days each.',
    'Export World DNA to transfer scenarios or back them up before updating.',
    'This synthetic model is an educational experiment. It does not predict real outcomes.',
    '', 'See LICENSE, THIRD_PARTY_NOTICES.md and licenses for terms.', ''].join('\r\n')
}

function build(native) {
  const label = native ? 'windows-x64' : 'web'
  const name = 'JANUS-' + version + '-' + label + '.zip'
  const zip = join(job, name)
  const stage = join(job, label)
  const extracted = join(job, 'extracted ' + label)
  const files = ['START HERE.txt']
  function add(from, to) {
    const src = join(root, from)
    assert.equal(realpathSync(src), resolve(src), 'Linked input ' + from)
    const target = join(stage, to)
    mkdirSync(dirname(target), {recursive:true})
    copyFileSync(src, target)
    files.push(to)
  }
  for (const f of common) add(f, f)
  for (const f of assets) add('dist/' + f, (native ? 'app/' : 'dist/') + f)
  if (native) for (const f of host) add('releases/desktop/' + f, f)
  else for (const f of launch) add(f, f)
  writeFileSync(join(stage, files[0]), notes(native))
  for (const f of files) utimesSync(join(stage, f), 946684800, 946684800)
  // USTAR retains the normalized modification time and leaves out the volatile
  // access and creation times Windows tar would otherwise store in ZIP entries.
  tar(stage, ['--format','ustar','-cf','payload.tar', ...files.sort()])
  tar(stage, ['-a','-cf',zip,'@payload.tar'])
  assert.deepEqual(tar(stage, ['-tf',zip]).trim().split(/\r?\n/).sort(), files)
  mkdirSync(extracted)
  tar(extracted, ['-xf',zip])
  for (const f of files) assert.equal(sha(join(extracted, f)), sha(join(stage, f)), 'Damaged entry ' + f)
  console.log('Round trip passed for ' + name + ', ' + files.length + ' files')
  return {name, zip, extracted}
}

function testDesktop(cwd) {
  const temp = join(job, 'smoke')
  mkdirSync(temp)
  execFileSync(join(cwd, 'JANUS.exe'), ['--verify'], {
    cwd, env:{...process.env, TEMP:temp, TMP:temp}, windowsHide:true, timeout:60000,
  })
  const {pass, day, replies} = JSON.parse(readFileSync(join(temp, 'janus-smoke.txt'), 'utf8'))
  const file = join(temp, 'janus-world.json')
  const world = JSON.parse(readFileSync(file, 'utf8'))
  assert(pass && replies > 0 && day > 30)
  assert.equal(day, world.branches[0].day)
  assert.equal(world.branches[0].config.population, 5000)
  console.log('Extracted native app ran, saved and exported day ' + day)
  return {day, file, world}
}

async function testWeb(cwd, native) {
  const { chromium, expect } = await import('@playwright/test')
  const server = spawn(process.execPath, ['scripts/launch.mjs','--latest','--no-open','--port',String(port)],
    { cwd, windowsHide:true, stdio:['ignore','pipe','inherit'] })
  let browser
  try {
    const [first] = await Promise.race([
      once(server.stdout,'data', {signal:AbortSignal.timeout(10000)}),
      once(server,'exit').then(() => {throw Error('Extracted web launcher exited early.')}),
    ])
    assert(first.toString().includes(origin), 'Unexpected launcher address')
    browser = await chromium.launch({channel:'chromium',headless:true})
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => {if(m.type()==='error') errors.push(m.text())})
    await page.route('**/*', route => {
      if(route.request().url().startsWith(origin+'/')) return route.continue()
      errors.push('Unexpected network request')
      return route.abort()
    })
    await page.goto(origin)
    await expect(page.locator('canvas')).toBeVisible()
    await expect(page.locator('main')).toHaveAttribute('data-day','30')
    const saves = () => page.getByRole('button',{name:'Worlds and saves',exact:true}).click()
    await saves()
    await page.locator('input[type=file]').setInputFiles(native.file)
    await expect(page.locator('main')).toHaveAttribute('data-day', String(native.day))
    await saves()
    const [download] = await Promise.all([page.waitForEvent('download'),
      page.getByRole('button',{name:'World DNA',exact:true}).click()])
    assert.deepEqual(JSON.parse(readFileSync(await download.path(),'utf8')), native.world)
    assert.deepEqual(errors, [])
    console.log('Extracted browser app imported and reproduced the native export offline.')
  } finally {
    server.kill()
    await browser?.close()
  }
}

const web = build(false), desktop = build(true)
for (const f of assets) assert.equal(sha(join(web.extracted,'dist',f)), sha(join(desktop.extracted,'app',f)))
if (verify) await testWeb(web.extracted, testDesktop(desktop.extracted))
const lines = [web, desktop].map(({zip,name}) => sha(zip) + '  ' + name)
writeFileSync(join(job, 'SHA256SUMS'), lines.join('\n') + '\n')
for (const file of [web.name,desktop.name,'SHA256SUMS']) renameSync(join(job,file), join(out,file))
console.log(lines.join('\n'))
