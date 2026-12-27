import { test, expect } from '@playwright/test'

test('interactive ceiling, alternate preset, matched branch, shortcuts and revenue layer', async ({
  page: p,
}) => {
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  const click = (name: string) => p.getByRole('button', { name, exact: true }).first().click()
  await p.goto('/')
  await click('Worlds and saves')
  await click('New world')
  await p.getByLabel('Population').fill('10000')
  await p.getByRole('combobox', { name: 'City preset' }).selectOption('green')
  await p.getByRole('combobox', { name: 'Starting conditions' }).selectOption('2')
  await click('Create world')
  await expect(p.locator('main')).toHaveAttribute('data-day', '0')
  await expect(p.locator('aside')).toContainText('10,000')
  await click('Advance time')
  await click('+180 days')
  await expect(p.locator('main')).toHaveAttribute('data-day', '180', { timeout: 15000 })
  await p.keyboard.press('b')
  await click('Create branch')
  await expect(p.locator('.universe')).toContainText('Alternate')
  await click('City view')
  await click('Revenue')
  await expect(p.locator('.scale.revenue')).toBeVisible()
  await p.keyboard.press('k')
  await p.getByPlaceholder('Type a command…').fill('Compare unemployment across all timelines')
  await click('Run')
  await expect(p.locator('.tree .arm')).toHaveCount(2)
  await expect(p.locator('.body')).toContainText('No measured difference over shared dates.')
  await p.keyboard.press('Escape')
  await expect(p.locator('dialog')).toHaveCount(0)
  expect(errors).toEqual([])
})
test('the canvas fallback still supports controls and a running simulation', async ({ page: p }) => {
  await p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (kind: string, ...args: unknown[]) {
        if (kind === 'webgl2') return null
        return Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await p.goto('/')
  await expect(p.locator('canvas')).toBeVisible()
  await p.getByRole('button', { name: 'Next day' }).click()
  await expect(p.locator('main')).toHaveAttribute('data-day', '31')
  await p.getByRole('button', { name: 'Meridian Spire' }).click()
  await expect(p.locator('.inside')).toContainText('Daily revenue')
  await p.getByRole('button', { name: 'Settings' }).click()
  await expect(p.locator('dialog')).toContainText('Canvas')
})
