// Source checkout commands. The prebuilt web release can skip this module.
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const has = flag => process.argv.includes(flag)
process.chdir(root)

function newer(path, timestamp) {
  if (!existsSync(path)) return false
  const item = statSync(path)
  if (!item.isDirectory()) return item.mtimeMs > timestamp
  return readdirSync(path).some(child => newer(join(path, child), timestamp))
}

function needsBuild() {
  if (!existsSync('dist/index.html')) return true
  const built = statSync('dist/index.html').mtimeMs
  return ['src', 'assets', 'public', 'index.html', 'package.json', 'package-lock.json', 'vite.config.ts']
    .some(path => newer(path, built))
}

function setup() {
  if (has('--latest') && !needsBuild()) return
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 22 || (major === 22 && minor < 12)) throw Error('Builds require Node.js 22.12 or newer.')
  if (!existsSync('package-lock.json')) throw Error('Source checkout incomplete. Re-extract project files.')

  process.env.TEMP = process.env.TMP = join(root, '.local/tmp')
  process.env.npm_config_cache = join(root, '.local/npm')
  process.env.PLAYWRIGHT_BROWSERS_PATH = join(root, '.local/browsers')
  mkdirSync(process.env.TEMP, { recursive: true })
  const run = command => execSync(command, { cwd: root, stdio: 'inherit', windowsHide: true })
  const installed = 'node_modules/.package-lock.json'
  if (!existsSync(installed) || !existsSync('node_modules/vite/bin/vite.js') ||
      newer('package-lock.json', statSync(installed).mtimeMs)) {
    run('npm ci --no-audit --no-fund')
  }
  if (has('--browsers')) run('node node_modules/playwright/cli.js install chromium')
  if (has('--test')) run('npm test')
  if (has('--build') || has('--latest')) run('npm run build')
  console.log('JANUS setup complete.')
}

try {
  setup()
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
