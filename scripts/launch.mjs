// Serve the built web bundle from a predictable, loopback-only origin. Keeping
// the same address matters because browser saves belong to a specific origin.
import { spawn } from 'node:child_process'
import { createReadStream, existsSync, realpathSync } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const open = args.includes('--open') && !args.includes('--no-open')
const portArg = args.indexOf('--port')
const port = portArg < 0 ? 4173 : Number(args[portArg + 1])
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Supply a port between 1 and 65535.')
  process.exit(1)
}
const host = '127.0.0.1'
const origin = `http://${host}:${port}/`
const folder = fileURLToPath(new URL('../dist/', import.meta.url))
if (args.includes('--latest') && existsSync(new URL('../src/', import.meta.url))) {
  await import('./launch-setup.mjs')
}
if (!existsSync(join(folder, 'index.html'))) {
  console.error('JANUS has no production build. Run npm run build or BUILD_JANUS.bat first.')
  process.exit(1)
}
const root = realpathSync(folder)
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
  '.webm': 'video/webm', '.mp4': 'video/mp4',
}

function openBrowser() {
  const [command, ...argv] = process.platform === 'win32'
    ? ['rundll32.exe', 'url.dll,FileProtocolHandler', origin]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', origin]
  const browser = spawn(command, argv, { windowsHide: true, stdio: 'ignore', detached: true })
  browser.on('error', () => console.error(`Open ${origin} in your browser.`))
  browser.unref()
}

const server = createServer(async (req, res) => {
  const fail = status => res.writeHead(status).end()
  if (req.headers.host !== `${host}:${port}`) return fail(403)
  if (!['GET', 'HEAD'].includes(req.method)) return fail(405)
  let path
  try {
    path = decodeURIComponent(req.url.split('?')[0])
  } catch {
    return fail(400)
  }
  if (path === '/') path = '/index.html'
  if (!path.startsWith('/') || /[\\:\x00]/.test(path) ||
      path.slice(1).split('/').some(part => !part || part.startsWith('.'))) return fail(404)
  try {
    const file = await realpath(join(root, path))
    if (!file.startsWith(root + sep)) return fail(404)
    const info = await stat(file)
    if (!info.isFile()) return fail(404)
    res.writeHead(200, {
      'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'X-JANUS': 'production',
    })
    if (req.method === 'HEAD') return res.end()
    const stream = createReadStream(file)
    stream.on('error', () => res.destroy())
    res.on('close', () => stream.destroy())
    stream.pipe(res)
  } catch {
    fail(404)
  }
})
server.on('error', async error => {
  if (error.code === 'EADDRINUSE' && open) {
    const current = await fetch(origin, {
      method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(1500),
    }).catch(() => null)
    if (current?.headers.get('X-JANUS') === 'production') {
      console.log(`JANUS is already running at ${origin}`)
      openBrowser()
      return
    }
  }
  console.error(`Cannot serve JANUS at ${origin} (${error.code}). Try node scripts/launch.mjs --port 4180 --open`)
  process.exitCode = 1
})
server.listen(port, host, () => {
  console.log(`JANUS is ready at ${origin}\nKeep this window open. Press Ctrl+C to stop.`)
  if (open) openBrowser()
})
