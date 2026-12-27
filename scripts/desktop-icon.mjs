// Recreate the Windows resource from the shared JANUS mark after branding changes.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const svg = await readFile(new URL('../assets/icon.svg', import.meta.url))
const sizes = [16, 24, 32, 48, 64, 128, 256]
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const frames = await page.evaluate(async ({ source, sizes }) => {
    const image = new Image()
    image.src = source
    await image.decode()
    return sizes.map(size => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      canvas.getContext('2d').drawImage(image, 0, 0, size, size)
      return canvas.toDataURL('image/png').split(',')[1]
    })
  }, { source: 'data:image/svg+xml;base64,' + svg.toString('base64'), sizes })

  // ICO uses a little-endian directory followed by one PNG per resolution.
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  const images = frames.map((encoded, i) => {
    const frame = Buffer.from(encoded, 'base64')
    const start = 6 + 16 * i
    header[start] = header[start + 1] = sizes[i] % 256
    header.writeUInt16LE(1, start + 4)
    header.writeUInt16LE(32, start + 6)
    header.writeUInt32LE(frame.length, start + 8)
    header.writeUInt32LE(offset, start + 12)
    offset += frame.length
    return frame
  })
  await writeFile(new URL('../desktop/JANUS.ico', import.meta.url), Buffer.concat([header, ...images]))
} finally {
  await browser.close()
}
