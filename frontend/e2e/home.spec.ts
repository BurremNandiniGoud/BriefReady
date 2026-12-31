import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('Home and the logo keep the brief, active tab, draft input, answers and undo history', async ({
  page,
}) => {
  const click = (name: string) => button(page, name).click()
  await click('Restaurant website')
  await click('Apply sample reply')
  await page.getByLabel('Deliverables item 1').fill('Restaurant landing page')
  await page.getByLabel('Complete Restaurant landing page').check()
  await click('Brief editor')
  await page.getByLabel('Project title').fill('My draft')
  await click('Home')
  await expect(page.getByLabel('Client request')).toHaveValue('')
  await expect(page.getByRole('heading', { name: 'My draft' })).toBeVisible()
  await page.getByLabel('Client request').fill('Another request')
  await page.getByRole('checkbox').check()
  await click('Resume brief')
  await expect(page.getByLabel('Project title')).toHaveValue('My draft')
  await click('Undo')
  await expect(page.getByLabel('Project title')).toHaveValue('Restaurant website')
  await click('Overview')
  await expect(page.locator('.readiness')).toContainText('75%')
  await expect(page.getByLabel('Complete Restaurant landing page')).toBeChecked()
  await click('BriefReady home')
  await expect(page.getByLabel('Client request')).toHaveValue('Another request')
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await click('New brief')
  await click('Cancel')
  await click('Portfolio website')
  await click('Cancel')
  await click('Resume brief')
  await expect(page.locator('.readiness')).toContainText('75%')
  await click('New brief')
  await click('Start new brief')
  await expect(button(page, 'Resume brief')).toHaveCount(0)
  await expect(page.getByLabel('Client request')).toHaveValue('')
})

test('manual and API briefs are only replaced after confirmation, failed analysis keeps both', async ({
  page,
}) => {
  let calls = 0
  await page.route('**/analyse', (route) => {
    calls++
    return calls === 1
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          json: {
            id: 'example',
            title: 'New client website',
            edges: [],
            nodes: [{ id: 'pages', type: 'decision', title: 'Two pages', status: 'confirmed' }],
          },
        })
  })
  const click = (name: string) => button(page, name).click()
  await page.getByLabel('Client request').fill('Create a flyer')
  await click('Edit manually without AI')
  await page.getByLabel('Project title').fill('First client')
  await click('Home')
  await page.getByLabel('Client request').fill('Please build two pages')
  await page.getByRole('checkbox').check()
  await click('Generate my brief')
  await click('Cancel')
  expect(calls).toBe(0)
  await click('Generate my brief')
  await click('Analyse and replace')
  await expect(page.getByRole('alert')).toBeVisible()
  await click('Resume brief')
  await expect(page.getByLabel('Project title')).toHaveValue('First client')
  await click('Home')
  await expect(page.getByLabel('Client request')).toHaveValue('Please build two pages')
  await page.getByRole('checkbox').check()
  await click('Retry analysis')
  await click('Analyse and replace')
  await expect(page.getByRole('heading', { name: 'New client website' })).toBeVisible()
  await click('Home')
  await expect(page.getByLabel('Client request')).toHaveValue('')
  await click('Resume brief')
  await expect(page.getByText('Two pages', { exact: true })).toBeVisible()
  expect(calls).toBe(2)
  await click('Home')
  await page.getByLabel('Client request').fill('Third request')
  await click('Edit manually without AI')
  await click('Start manual brief')
  await expect(page.locator('.message')).toHaveText('Third request')
})

test('Home remains labelled and reachable on narrow and wide screens', async ({ page }) => {
  await button(page, 'Restaurant website').click()
  for (const width of [300, 320, 375, 390, 412, 430, 680, 681, 761, 801, 1024, 1440]) {
    await page.setViewportSize({ width, height: 760 })
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(button(page, 'Home')).toBeInViewport()
    await expect(button(page, 'Home').getByText('Home')).toBeVisible()
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
    await button(page, 'Home').click()
    await expect(button(page, 'Resume brief')).toBeInViewport()
    await expect(page.locator('#client')).toBeVisible()
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
    await button(page, 'Resume brief').click()
  }
})
