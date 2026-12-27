// Build an x64 native WinForms window around the production web bundle.
// This uses the Windows .NET Framework compiler and the installed WebView2
// Runtime. No SDK installs or machine-wide configuration changes are needed.
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  copyFileSync, cpSync, existsSync, mkdirSync, readFileSync,
  realpathSync, renameSync, writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const cache = join(root, '.local/desktop')
const out = join(root, 'releases/desktop')
const dist = join(root, 'dist')
const run = (file, args) => execFileSync(file, args, {
  cwd: root, windowsHide: true, stdio: 'inherit', timeout: 60000,
})

async function webview() {
  const version = '1.0.3650.58'
  const digest = '911a472128c82ac8baa0c486c23342cc9dd6e7dc50d754e676726642ca065c60'
  const name = `microsoft.web.webview2.${version}.nupkg`
  const archive = join(cache, name)
  const verified = bytes => createHash('sha256').update(bytes).digest('hex') === digest
  if (!existsSync(archive) || !verified(readFileSync(archive))) {
    console.log(`Fetching the pinned Microsoft WebView2 SDK ${version} ...`)
    const url = `https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${version}/${name}`
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) })
    if (!response.ok) throw Error(`WebView2 SDK fetch failed (HTTP ${response.status}).`)
    const bytes = Buffer.from(await response.arrayBuffer())
    if (!verified(bytes)) throw Error('WebView2 SDK checksum mismatch.')
    writeFileSync(archive, bytes)
  }
  const files = {
    'lib/net462/Microsoft.Web.WebView2.Core.dll': 'Microsoft.Web.WebView2.Core.dll',
    'lib/net462/Microsoft.Web.WebView2.WinForms.dll': 'Microsoft.Web.WebView2.WinForms.dll',
    'runtimes/win-x64/native/WebView2Loader.dll': 'WebView2Loader.dll',
    'LICENSE.txt': 'WebView2-LICENSE.txt',
  }
  run(join(process.env.WINDIR, 'System32/tar.exe'), ['-xf', archive, '-C', cache, ...Object.keys(files)])
  return files
}

function verify(exe) {
  const report = join(process.env.TEMP, 'janus-smoke.txt')
  writeFileSync(report, 'The desktop host did not reach the smoke check.')
  try {
    run(exe, ['--verify'])
  } catch (error) {
    throw Error(`${error.message}\n${readFileSync(report, 'utf8')}`)
  }
  const status = JSON.parse(readFileSync(report, 'utf8'))
  if (!status.pass) throw Error('Incomplete desktop smoke check.')
  const exported = JSON.parse(readFileSync(join(process.env.TEMP, 'janus-world.json'), 'utf8'))
  if (exported.branches[0].day !== status.day) throw Error('World DNA has a different day from the active simulation.')
  console.log('Desktop smoke check passed.', { ...status, checkpoint: true, exportedDay: exported.branches[0].day })
}

async function build() {
  if (process.platform !== 'win32') throw Error('The desktop build requires Windows x64.')
  if (!existsSync(join(dist, 'index.html'))) throw Error('Build the web application first with BUILD_JANUS.bat.')
  const compiler = join(process.env.WINDIR, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe')
  if (!existsSync(compiler)) throw Error('Missing Windows .NET Framework x64 C# compiler. Web mode is still usable.')
  process.env.TEMP = process.env.TMP = join(cache, 'tmp')
  mkdirSync(process.env.TEMP, { recursive: true })
  const libraries = await webview()
  run(compiler, [
    '/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/warnaserror+',
    '/out:' + join(cache, 'JANUS.exe'),
    '/win32icon:' + join(root, 'desktop/JANUS.ico'),
    '/win32manifest:' + join(root, 'desktop/app.manifest'),
    '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll',
    '/reference:' + join(cache, 'lib/net462/Microsoft.Web.WebView2.Core.dll'),
    '/reference:' + join(cache, 'lib/net462/Microsoft.Web.WebView2.WinForms.dll'),
    join(root, 'desktop/Janus.cs'),
  ])
  mkdirSync(out, { recursive: true })
  const exe = join(out, 'JANUS.exe')
  copyFileSync(join(cache, 'JANUS.exe'), exe)
  for (const [source, target] of Object.entries(libraries)) copyFileSync(join(cache, source), join(out, target))
  for (const name of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
    if (existsSync(join(root, name))) copyFileSync(join(root, name), join(out, name))
  }
  if (existsSync(join(root, 'licenses'))) cpSync(join(root, 'licenses'), join(out, 'licenses'), { recursive: true })
  // Retire only the generated app bundle, keeping existing desktop saves intact.
  const app = join(out, 'app')
  if (existsSync(app)) {
    if (realpathSync(app) !== resolve(app) || realpathSync(cache) !== resolve(cache)) {
      throw Error('Unexpected desktop bundle or cache directory link.')
    }
    renameSync(app, join(cache, 'prior-' + randomUUID()))
  }
  cpSync(dist, app, { recursive: true })
  console.log(`Built ${exe}`)
  if (process.argv.includes('--verify')) verify(exe)
}

build().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
