import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const viewer = (page: Page) => page.getByRole('dialog', { name: 'Full screen dependency graph' })
async function fits(page: Page) {
  const panel = viewer(page)
  await expect(panel).toBeVisible()
  await expect
    .poll(() =>
      panel.locator('.br-graph-stage').evaluate((stage) => {
        const rect = stage.getBoundingClientRect()
        const nodes = Array.from(stage.querySelectorAll('.react-flow__node')).map((n) =>
          n.getBoundingClientRect(),
        )
        return (
          nodes.length > 0 &&
          nodes.every(
            (n) =>
              n.width > 0 &&
              n.left >= rect.left - 1 &&
              n.right <= rect.right + 1 &&
              n.top >= rect.top - 1 &&
              n.bottom <= rect.bottom + 1,
          )
        )
      }),
    )
    .toBe(true)
  const overflow = await panel.evaluate((el) => el.scrollWidth - el.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Restaurant website', exact: true }).click()
  await button(page, 'Dependency graph').click()
  await expect(page.locator('.react-flow__node').first()).toBeVisible()
})

test('the inline graph refits when rotating or resizing the workspace', async ({ page }) => {
  await button(page, 'Show full graph').click()
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await expect
      .poll(() =>
        page.locator('.canvas').evaluate((canvas) => {
          const box = canvas.getBoundingClientRect()
          const nodes = Array.from(canvas.querySelectorAll('.react-flow__node'), (node) =>
            node.getBoundingClientRect(),
          )
          const left = Math.min(...nodes.map((n) => n.left))
          const right = Math.max(...nodes.map((n) => n.right))
          return (
            left >= box.left &&
            right <= box.right &&
            Math.abs((left + right) / 2 - (box.left + box.right) / 2) < 2
          )
        }),
      )
      .toBe(true)
  }
})

test('expanded graph fits all items and closes to the exact same view', async ({ page }) => {
  await button(page, 'Show full graph').click()
  await page.getByLabel('Inspect node').selectOption('method')
  await page.locator('.react-flow__controls-zoomin').click()
  await button(page, 'Full screen').scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollTo(0, 95))
  const snapshot = () =>
    page.evaluate(() => ({
      scrollY: window.scrollY,
      transform: document.querySelector<HTMLElement>('.canvas .react-flow__viewport')!.style
        .transform,
      selected: document.querySelector<HTMLSelectElement>('[aria-label="Inspect node"]')!.value,
      current: document.querySelector('[aria-current=page]')!.textContent,
      count: document.querySelectorAll('.react-flow__node').length,
    }))
  const before = await snapshot()
  await button(page, 'Full screen').click()
  await fits(page)
  const dialog = viewer(page)
  await expect(dialog.locator('.react-flow__node')).toHaveCount(before.count)
  await dialog.locator('[data-id=booking].react-flow__node').click()
  await expect(dialog.locator('.br-graph-current strong')).toHaveText('Online table booking')
  const zoom = dialog.locator('.br-zoom span')
  const initialZoom = await zoom.innerText()
  await dialog.getByRole('button', { name: 'Zoom in' }).click()
  await expect(zoom).not.toHaveText(initialZoom)
  await button(page, 'Fit all').click()
  await fits(page)
  await button(page, 'Back to brief').click()
  await expect(dialog).toBeHidden()
  await expect(button(page, 'Full screen')).toBeFocused()
  await expect.poll(snapshot).toEqual(before)
  await expect(button(page, 'Focus selection')).toBeVisible()
})

test('browser back, forward and Escape keep unsaved changes and the scenario', async ({ page }) => {
  await button(page, 'Brief editor').click()
  await page.getByLabel('Project title').fill('My unsaved brief')
  await button(page, 'Dependency graph').click()
  await button(page, 'Automatic confirmation').click()
  const count = await page.locator('.react-flow__node').count()
  await button(page, 'Full screen').click()
  await fits(page)
  expect(await viewer(page).locator('.react-flow__node').count()).toBeGreaterThan(count)
  await expect(viewer(page).locator('.react-flow__node[data-id=staff]')).toHaveCount(0)
  await page.goBack()
  await expect(viewer(page)).toBeHidden()
  await expect(button(page, 'Automatic confirmation')).toHaveAttribute('aria-pressed', 'true')
  await page.goForward()
  await fits(page)
  await page.keyboard.press('Escape')
  await expect(viewer(page)).toBeHidden()
  await expect(page.locator('.react-flow__node')).toHaveCount(count)
  await expect(button(page, 'Show full graph')).toBeVisible()
  await button(page, 'Brief editor').click()
  await expect(page.getByLabel('Project title')).toHaveValue('My unsaved brief')
})

test('reopening from the list, rotation and a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await button(page, 'List view').click()
  await page.locator('.node-list').evaluate((el) => (el.scrollTop = 120))
  await button(page, 'Full screen').click()
  await fits(page)
  for (const [width, height] of [
    [820, 390],
    [320, 640],
    [1440, 790],
  ]) {
    await page.setViewportSize({ width, height })
    await fits(page)
  }
  await page.keyboard.press('Escape')
  await expect(viewer(page)).toBeHidden()
  await expect(page.locator('.node-list')).toBeVisible()
  expect(await page.locator('.node-list').evaluate((el) => el.scrollTop)).toBe(120)
  await button(page, 'Full screen').click()
  await fits(page)
  await page.goBack()
  await expect(page.locator('.node-list')).toBeVisible()
  await expect(viewer(page)).toBeHidden()
})
