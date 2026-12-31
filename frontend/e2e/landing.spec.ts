import { expect, test } from '@playwright/test'

test('the interactive example traces scope and uses the real reply without processing client text', async ({
  page,
}) => {
  let calls = 0
  page.on('request', (req) => {
    if (req.method() === 'POST') calls++
  })
  await page.goto('/')
  const example = page.locator('#how-it-works')
  const proof = page.locator('#example-review')
  await expect(proof.locator('.source-active')).toHaveText('online table booking')
  await expect(proof.getByRole('status')).toContainText(
    'Booking method is undefined—could be a request form or live table availability.',
  )
  await page.getByRole('button', { name: 'Trace a requirement' }).click()
  await expect(proof.locator('.source-active')).toHaveText("I'll send the photos by 10 January.")
  await expect(proof.locator('.result-active')).toContainText(
    'Client supplies photos by 10 January',
  )
  await expect(proof.getByRole('status')).toContainText(
    '10 January is the photo deadline. The launch date remains unspecified.',
  )
  await expect(proof.locator('.thread path')).toHaveAttribute('d', /^M .+ Q /)
  await proof.getByText('Please launch ASAP.', { exact: true }).click()
  await expect(proof.locator('.result-active')).toHaveText('What is the exact launch date?')
  await proof.getByText('Who confirms each booking?').click()
  await expect(proof.locator('.source-active')).toHaveText('online table booking')
  await expect(proof.getByRole('status')).toContainText('whether staff or the website')
  await proof.getByText('Who provides the website text?').click()
  await expect(proof.locator('.source-active,.thread')).toHaveCount(0)
  await expect(proof.getByRole('status')).toContainText('No supporting statement found')
  await expect(proof.locator('.annotation')).toHaveCSS('border-style', 'dashed')
  await page.getByRole('navigation', { name: 'Main' }).getByText('How it works').click()
  await expect(example).toBeInViewport()
  await expect(example).toContainText('Who should confirm bookings')
  await expect(example).toContainText('50% ready')
  await example.getByText('Preview original brief').click()
  await expect(example.locator('pre')).not.toContainText('24 January')
  await example.getByText('Add sample reply').click()
  await expect(example).toContainText('75% ready')
  await expect(example.locator('pre')).toContainText('Launch on 24 January')
  await example.getByText('Launch date').click()
  await expect(example.locator('.impact-note')).toContainText('Launch on 24 January')
  await expect(example.locator('.branches')).toContainText('10 January')
  await expect(example.locator('.branches')).toContainText('No longer relevant')
  await example.getByText('Reset example').click()
  await expect(example).toContainText('50% ready')
  await expect(example.locator('pre')).not.toContainText('24 January')
  await page.getByRole('button', { name: 'Instant confirmation', exact: true }).click()
  await expect(page.locator('.preview-tree')).toContainText('Double-booking prevention')
  await page.locator('.hero-actions a').click()
  await expect(page.getByLabel('Client request')).toBeFocused()
  await expect(page.getByLabel('Client request')).toBeInViewport()
  await expect(page.getByLabel('Client request')).toHaveValue('')
  expect(calls).toBe(0)
})

test('the source trace stays aligned across the inline and floating layouts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const desk = page.locator('#example-review')
  await desk.getByText('Client supplies photos by 10 January').press('Enter')
  for (const width of [1440, 1024, 1023, 320, 1366]) {
    await page.setViewportSize({ width, height: 768 })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
    if (width < 1024) {
      await expect(desk.locator('.thread')).toBeHidden()
      await expect(desk.locator('.result-active + .annotation')).toHaveCSS('position', 'static')
      continue
    }
    await expect(page.locator('.review-action small')).toBeInViewport({ ratio: 1 })
    await expect(desk.locator('.annotation')).toHaveCSS('position', 'absolute')
    await expect
      .poll(() =>
        desk.evaluate((el) => {
          const path = el.querySelector<SVGPathElement>('.thread path')!
          const svg = path.ownerSVGElement!.getBoundingClientRect()
          const source = el.querySelector('.source-active span')!.getBoundingClientRect()
          const row = el.querySelector('.result-active')!.getBoundingClientRect()
          const start = path.getPointAtLength(0)
          const end = path.getPointAtLength(path.getTotalLength())
          return Math.max(
            Math.abs(svg.left + start.x - source.right - 11),
            Math.abs(svg.top + start.y - source.top - source.height / 2),
            Math.abs(svg.left + end.x - row.right),
            Math.abs(svg.top + end.y - row.top - row.height / 2),
          )
        }),
      )
      .toBeLessThan(2)
  }
})

test('Open Sandbox opens the local restaurant sample and respects draft protection', async ({
  page,
}) => {
  await page.goto('/')
  const sandbox = page.getByRole('button', { name: 'Open Sandbox' })
  await sandbox.click()
  await expect(page.getByRole('heading', { name: 'Restaurant website' })).toBeVisible()
  await page.getByRole('button', { name: 'Home', exact: true }).click()
  await page.getByLabel('Client request').fill('Keep this request')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await sandbox.click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByLabel('Client request')).toHaveValue('Keep this request')
  await expect(page.getByRole('button', { name: 'Resume brief' })).toBeVisible()
})

test('the mobile menu supports keyboard dismissal and reduced-motion navigation', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Open navigation' })
  await menu.click()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await menu.click()
  await page.getByRole('dialog').getByText('FAQ').click()
  await expect(page.locator('#faq')).toBeInViewport()
  const first = page.locator('.faq-item button').first()
  await first.press('Enter')
  await expect(first).toHaveAttribute('aria-expanded', 'true')
  await first.press('Space')
  await expect(first).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('button', { name: 'New brief' }).click()
  await expect(page.getByLabel('Client request')).toBeFocused()
  await page.getByLabel('Client request').fill('a'.repeat(12001))
  await page.getByRole('checkbox').check()
  await expect(page.getByRole('alert')).toContainText('12,000')
  await expect(page.getByRole('button', { name: 'Generate my brief' })).toBeDisabled()
  await expect(page.getByText('Edit manually without AI')).toBeEnabled()
})

test('sample editing, booking controls and keyboard evidence navigation', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Trace a requirement' }).press('Enter')
  await expect(page.locator('.annotation q')).toHaveText("I'll send the photos by 10 January.")
  await expect(page.locator('.thread')).toBeHidden()
  await page.getByLabel('Contact number').fill('0000')
  await page.getByText('Request a table').click()
  await expect(page.locator('.booking [role=status]')).toContainText('Awaiting staff confirmation')
  await page.getByText('Instant confirmation', { exact: true }).click()
  await page.getByText('6:30', { exact: true }).click()
  await page.getByRole('button', { name: 'Confirm booking', exact: true }).click()
  await expect(page.locator('.booking [role=status]')).toContainText('6:30 pm · Table confirmed')
  await page.getByRole('button', { name: 'Edit example 1' }).click()
  await expect(page.getByLabel('Client request')).toHaveValue(/restaurant website/)
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await page.getByRole('button', { name: 'Restaurant website', exact: true }).click()
  await page.getByText('Open sample', { exact: true }).click()
  await page.getByRole('button', { name: 'Requirements', exact: true }).click()
  await page.getByRole('button', { name: 'Launch date unclear' }).press('Enter')
  await expect(page.locator('.detail q')).toHaveText('Please launch ASAP.')
  await page.getByRole('button', { name: 'Request', exact: true }).click()
  await expect(page.locator('.message .marked')).toHaveText('Please launch ASAP.')
  await page.getByRole('button', { name: 'Dismiss evidence' }).click()
  await expect(page.locator('.message .marked')).toHaveCount(0)
  await page.getByText('Apply sample reply').click()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await expect(page.locator('.readiness')).toContainText('6 of 8')
})

test('a conflicting page count exposes both exact quotes and no confirmation', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Portfolio website', { exact: true }).click()
  await page.getByRole('button', { name: 'Page structure needs review conflict' }).click()
  await expect(page.locator('.selected-source q')).toHaveText([
    'one-page photography portfolio',
    'a separate projects page',
  ])
  await expect(page.locator('.detail q')).toHaveCount(2)
  await page.getByRole('button', { name: 'Dismiss evidence' }).click()
  await expect(page.locator('.detail')).toHaveCount(0)
})
