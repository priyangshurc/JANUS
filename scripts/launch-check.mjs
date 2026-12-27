// Verify that desktop and browser editions can exchange an exact scenario.
// Run after desktop.mjs --verify, with the web edition listening on loopback.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
process.env.TEMP = process.env.TMP = join(root, '.local/tmp')
process.env.PLAYWRIGHT_BROWSERS_PATH = join(root, '.local/browsers')
const { chromium, expect } = await import('@playwright/test')
const port = Number(process.argv[2] ?? 4173)
assert(Number.isInteger(port) && port > 0 && port <= 65535, 'Expected the local web server port.')
const origin = 'http://127.0.0.1:' + port
const desktopPath = join(root, '.local/desktop/tmp/janus-world.json')
const desktop = JSON.parse(await readFile(desktopPath, 'utf8'))
const restoredDay = String(desktop.branches[0].day)
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = [], offsite = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.route('**/*', route => {
    const url = route.request().url()
    if (url.startsWith(origin + '/')) return route.continue()
    offsite.push(url)
    return route.abort()
  })

  const day = page.locator('[data-day]')
  const button = name => page.getByRole('button', { name, exact: true })
  const worlds = () => button('Worlds and saves').click()
  await page.goto(origin)
  await expect(day).toHaveAttribute('data-day', '30')
  await worlds()
  await page.locator('input[type=file]').setInputFiles(desktopPath)
  await expect(day).toHaveAttribute('data-day', restoredDay)
  await expect(page.locator('dialog')).toHaveCount(0)
  await button('Save checkpoint').click()
  await page.reload()
  await expect(day).toHaveAttribute('data-day', '30')
  await worlds()
  await page.locator('dialog button').filter({ hasText: 'Baseline · Day ' + restoredDay }).first().click()
  await expect(day).toHaveAttribute('data-day', restoredDay)

  await worlds()
  const saved = page.waitForEvent('download')
  await button('World DNA').click()
  const download = await saved
  const roundtrip = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.deepEqual(roundtrip, desktop)
  assert.deepEqual(errors, [])
  assert.deepEqual(offsite, [])
  console.log('Desktop to browser round trip passed.', { restoredDay, errors, offsite })
} finally {
  await browser.close()
}
