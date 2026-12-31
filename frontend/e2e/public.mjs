import { chromium, expect } from '@playwright/test'
import process from 'node:process'
import console from 'node:console'
import { URL } from 'node:url'
const url = process.argv[2]
if (!url?.startsWith('https://')) throw Error('Supply the public HTTPS deployment URL.')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  page.on('response', (res) => {
    if (res.status() >= 400 || res.request().resourceType() === 'script')
      console.log(res.status(), new URL(res.url()).pathname, res.headers()['content-type'])
  })
  page.on('requestfailed', (req) =>
    console.log(new URL(req.url()).pathname, req.failure()?.errorText),
  )
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' })
  console.log('Anonymous page', response?.status(), await page.title())
  const restaurant = page.getByRole('button', { name: 'Restaurant website', exact: true })
  if (!(await restaurant.isVisible())) {
    try {
      await restaurant.waitFor({ timeout: 20000 })
    } catch {
      console.log((await page.locator('body').innerText()).slice(0, 450))
      throw Error('Workspace did not open directly')
    }
  }
  await restaurant.click()
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  await page.getByText('Online table booking', { exact: true }).click()
  await expect(page.locator('button.marked')).toHaveText('online table booking')
  await page.getByText('View dependencies').click()
  await expect(page.locator('.react-flow__node').first()).toBeVisible()
  await expect(page.locator('.react-flow__minimap-node').first()).toBeVisible()
  await page.getByRole('button', { name: 'Overview' }).click()
  await page.getByRole('button', { name: 'Apply sample reply' }).click()
  await expect(page.getByText('75%', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Brief editor' }).click()
  await page.getByLabel('Project title').fill('Public sample')
  await page.getByRole('button', { name: 'Preview' }).click()
  await expect(page.locator('pre')).toContainText('Public sample')
  await page.reload()
  await expect(page.getByLabel('Client request')).toHaveValue('')
  expect(errors).toEqual([])
  console.log('Passed anonymous access, source, graph, sample update, editor and refresh checks.')
} finally {
  await browser.close()
}
