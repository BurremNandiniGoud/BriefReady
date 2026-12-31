import { expect, test, type Page } from '@playwright/test'

async function sample(page: Page) {
  await page.getByRole('button', { name: 'Restaurant website', exact: true }).click()
  await expect(page.getByText('Sample mode', { exact: true })).toBeVisible()
}
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('source, edit, checklist, client reply, history, undo and export', async ({ page }) => {
  await sample(page)
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Online table booking confirmed' }).click()
  await expect(page.locator('.marked')).toHaveText('online table booking')
  await page.locator('.marked').click()
  await button(page, 'Edit Online table booking').click()
  await page.getByLabel('Requirement wording').fill('Table booking for guests')
  await button(page, 'Done').click()
  await button(page, 'Overview').click()
  await button(page, 'Add deliverable').click()
  await page.getByLabel('Deliverables item 4').fill('Test forms')
  await page.getByLabel('Complete Test forms').check()
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  await button(page, 'Remove Test forms').click()
  await expect(page.getByLabel('Deliverables item 4')).toHaveCount(0)
  await button(page, 'Apply sample reply').click()
  await expect(page.getByText('75%', { exact: true })).toBeVisible()
  await expect(page.getByText('Photos due by 10 January', { exact: true })).toBeVisible()
  await button(page, 'History').click()
  await expect(page.getByRole('dialog')).toContainText('Staff confirm bookings by phone')
  await button(page, 'Close').click()
  await button(page, 'Brief editor').click()
  await page.getByLabel('Project title').fill('My new title')
  await button(page, 'Undo').click()
  await expect(page.getByLabel('Project title')).toHaveValue('Restaurant website')
  await button(page, 'Redo').click()
  await button(page, 'Copy brief').click()
  await expect(page.getByText('Copied to clipboard')).toBeVisible()
  const result = await page.evaluate(() => navigator.clipboard.readText())
  expect(result).toContain('My new title')
  expect(result).toContain('Table booking for guests (User-modified)')
  expect(result).toContain('Launch on 24 January')
  expect(result).not.toContain('Test forms')
  await button(page, 'Preview').click()
  await expect(page.locator('pre')).toHaveText(result)
  const file = page.waitForEvent('download')
  await button(page, '.md').click()
  expect((await file).suggestedFilename()).toBe('briefready.md')
  await button(page, 'Clear workspace').click()
  await page.getByRole('dialog').getByText('Clear workspace', { exact: true }).click()
  await expect(page.getByLabel('Client request')).toHaveValue('')
})
test('mobile Request reveals a late quotation and keeps the current view readable', async ({
  page,
}) => {
  const quote = 'Launch by Tuesday.'
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.route('**/analyse', (route) =>
    route.fulfill({
      json: {
        id: 'training',
        title: 'Staff training',
        edges: [],
        nodes: [
          {
            id: 'date',
            type: 'decision',
            status: 'confirmed',
            title: 'Tuesday launch',
            sources: [{ messageId: 'request', label: 'Original request', quote }],
          },
        ],
      },
    }),
  )
  await page.getByLabel('Client request').fill('Provide training materials. '.repeat(60) + quote)
  await page.getByRole('checkbox').check()
  await button(page, 'Generate my brief').click()
  await button(page, 'Requirements').click()
  await button(page, 'Tuesday launch confirmed').click()
  const activeColor = await button(page, 'Requirements').evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  )
  const request = button(page, 'Request')
  await request.click()
  await expect(page.locator('.desk-nav [aria-current]')).toHaveText('Request')
  await expect(page.locator('.sources .marked')).toBeInViewport({ ratio: 0.99 })
  await request.hover()
  await expect(request).toHaveCSS('background-color', activeColor)
  await page.setViewportSize({ width: 1152, height: 812 })
  await expect(page.locator('.desk-nav [aria-current]')).toHaveText('Requirements')
})

test('question answer and removal from queue', async ({ page }) => {
  await sample(page)
  await button(page, 'Questions').click()
  const q = page.getByRole('article').first()
  await q.getByRole('textbox').fill('Phone confirmation')
  await q.getByText('Mark resolved manually').click()
  await expect(page.locator('article')).toHaveCount(3)
  await page.getByText(/Resolved & inactive/).click()
  await expect(page.getByText(/Resolved · Phone confirmation/)).toBeVisible()
  await button(page, 'Overview').click()
  await expect(page.getByText('63%', { exact: true })).toBeVisible()
})
test('clipboard, consent, offline fallback and reset', async ({ page }) => {
  await page.route('**/analyse', (route) => route.fulfill({ status: 503 }))
  await page.evaluate(() => navigator.clipboard.writeText('<script>private</script>'))
  await button(page, 'Paste').click()
  await expect(page.getByLabel('Client request')).toHaveValue('<script>private</script>')
  await expect(button(page, 'Generate my brief')).toBeDisabled()
  await page.getByRole('checkbox').check()
  await button(page, 'Generate my brief').click()
  await expect(page.getByRole('alert')).toContainText('unavailable')
  await button(page, 'Edit manually').click()
  await expect(page.locator('.message')).toHaveText('<script>private</script>')
  await page.getByLabel('Project title').fill('Draft')
  await button(page, 'Reset').click()
  await button(page, 'Reset brief').click()
  await expect(page.getByLabel('Project title')).toHaveValue('Untitled brief')
})

test('manual creation, changing headings and reordering keep exports current', async ({ page }) => {
  await page.getByLabel('Client request').fill('A brief without external processing')
  await button(page, 'Edit manually without AI').click()
  await button(page, 'Toggle Confirmed scope').click()
  await page.getByLabel('Heading for Confirmed scope').fill('Review scope')
  for (const [i, word] of ['Alpha', 'Beta'].entries()) {
    await button(page, 'Add item').click()
    await page.getByLabel('Confirmed scope item ' + (i + 1)).fill(word)
  }
  await button(page, 'Move item 2 up').click()
  await button(page, 'Copy Review scope').click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/Review scope[\s\S]*Beta[\s\S]*Alpha/)
  await button(page, 'Copy Markdown').click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('## Review scope')
  await button(page, 'New brief').click()
  await button(page, 'Cancel').click()
  await expect(page.getByLabel('Confirmed scope item 1')).toHaveValue('Beta')
})
test('review sections, sample switch, client message templates and question clipboard', async ({
  page,
}) => {
  await button(page, 'Sample request').click()
  await page.getByRole('dialog').getByText('E-commerce application').click()
  await expect(page.getByText('Loyalty programme')).toBeVisible()
  await expect(page.getByText('Exclusions')).toBeVisible()
  await button(page, 'Questions').click()
  await button(page, 'Copy high & critical').click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('How should customers pay for orders?')
  await button(page, 'Copy all unanswered').click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('What is your return policy?')
  await button(page, 'Copy question').first().click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('How should customers pay for orders?')
  await button(page, 'Sample request').click()
  await button(page, 'Portfolio website').click()
  await button(page, 'Open sample').click()
  await expect(page.getByText('Conflicts')).toBeVisible()
  await button(page, 'Apply sample reply').click()
  await expect(page.getByText('Conflicts')).toHaveCount(0)
})
for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1366, 1440, 1920]) {
  test('responsive workflow ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width < 750 ? 844 : width === 1366 ? 768 : 960 })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const inspect = async (name: string) => {
      await page.evaluate(() => document.fonts.ready)
      const issues = await page.evaluate(() => {
        const bad: string[] = []
        if (document.body.scrollWidth > innerWidth) bad.push('body overflow')
        for (const label of document.querySelectorAll<HTMLElement>(
          '.question-link .badge, .section-heading',
        )) {
          if (
            label.scrollHeight > label.clientHeight + 1 ||
            label.scrollWidth > label.clientWidth + 1
          ) {
            bad.push('clipped ' + label.getAttribute('aria-label'))
          }
          if (label.matches('.badge') && label.clientHeight > 32)
            bad.push('wrapped ' + label.textContent)
        }
        const els = [
          ...document.querySelectorAll<HTMLElement>(
            'button, input, textarea, h1, h2, h3, select, .panel',
          ),
        ]
        for (const el of els) {
          const r = el.getBoundingClientRect()
          if (!r.width || el.closest('.react-flow__viewport, .node-list, .sources')) continue
          if (r.right > innerWidth + 1 || r.left < -1) bad.push(el.outerHTML.slice(0, 90))
          if (el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 2)
            bad.push('clipped ' + el.textContent)
        }
        for (const container of document.querySelectorAll(
          '.bar,nav,.line,.action-line,.samples,.intro',
        )) {
          const rects = [...container.children]
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width && r.height)
          for (const [i, a] of rects.entries())
            for (const b of rects.slice(i + 1)) {
              if (
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 &&
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
              )
                bad.push('overlap in ' + container.className)
            }
        }
        return bad
      })
      expect.soft(issues, name).toEqual([])
      if ([320, 390, 1366, 1440].includes(width))
        await page.screenshot({ path: info.outputPath(name + '.png'), fullPage: true })
    }
    await inspect('entry')
    await page.keyboard.press('Tab')
    await expect(button(page, 'New brief')).toBeFocused()
    await sample(page)
    await inspect('initial')
    await button(page, 'Dependency graph').click()
    await expect(page.locator('.react-flow__node').first()).toBeVisible()
    const mapNodes = page.locator('.react-flow__minimap-node')
    await expect(mapNodes.first()).toBeVisible()
    await expect(mapNodes).toHaveCount(await page.locator('.react-flow__node').count())
    await page.locator('.react-flow__controls-zoomin').click()
    await page.locator('.react-flow__controls-zoomout').click()
    await page.locator('.react-flow__controls-fitview').click()
    await page
      .locator('.react-flow__node')
      .filter({ hasText: 'Staff confirmation' })
      .first()
      .click()
    await expect(page.locator('.node-detail h3')).toHaveText('Staff confirmation')
    await inspect('graph')
    await button(page, 'Automatic confirmation').click()
    await expect(page.locator('.option.chosen')).toContainText('Live table availability')
    await button(page, 'Reset scenario').click()
    await button(page, 'Show full graph').click()
    await button(page, 'List view').click()
    await expect(page.locator('.node-list')).toContainText('Double-booking prevention')
    await inspect('list')
    for (const tab of ['Questions', 'Brief editor', 'Requirements', 'Overview']) {
      await button(page, tab).click()
      await inspect(tab)
    }
    await expect(page.getByText('50%', { exact: true })).toBeVisible()
    expect(errors).toEqual([])
  })
}
