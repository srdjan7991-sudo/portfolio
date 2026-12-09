import { expect, test } from '@playwright/test'

const article = page => page.locator('#work-mede')
const story = page => article(page).locator('[data-mede-story]')
const april = sequence => sequence.locator('[data-story-mark="3:operations"]')
async function geometry(mark) {
  const attributes = await mark.evaluate(node => ['x', 'y', 'width', 'height'].map(key => node.getAttribute(key)))
  const values = attributes.map(value => Number.parseFloat(value))
  expect(values.every(Number.isFinite), `Invalid mark geometry: ${attributes.join(', ')}`).toBe(true)
  return values
}

async function seek(track, progress) {
  await track.evaluate((node, value) => {
    const bounds = node.getBoundingClientRect()
    const viewportHeight = document.documentElement.clientHeight
    const start = scrollY + bounds.top - viewportHeight * 0.18
    const end = scrollY + bounds.bottom - viewportHeight * 0.72
    scrollTo({ top: start + (end - start) * value, behavior: 'instant' })
  }, progress)
  await expect.poll(() => track.evaluate(node => {
    const { top, height } = node.getBoundingClientRect()
    const viewportHeight = document.documentElement.clientHeight
    return (viewportHeight * 0.18 - top) / (height - viewportHeight * 0.54)
  })).toBeCloseTo(progress, 2)
}

function difference(first, second) {
  return Math.max(...first.map((value, index) => Math.abs(value - second[index])))
}

test('scrubs the same observations in both directions and preserves visitor report filters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('./#mede-report-story')
  await page.evaluate(() => document.fonts.ready)
  await expect(page.getByRole('heading', { name: 'From data to decision', exact: true })).toBeFocused()

  const sequence = story(page)
  const track = sequence.locator('[data-mede-story-track]')
  const stage = track.locator('[data-mede-story-stage]')
  const mark = april(sequence)
  const cue = sequence.locator('[data-story-comparison]')
  await expect(stage).toHaveCSS('position', 'sticky')
  const originalMark = await mark.elementHandle()

  await seek(track, -0.1)
  await expect(cue).toHaveCSS('opacity', '0')
  await expect.poll(async () => (await geometry(mark))[2]).toBeGreaterThan(40)
  const matrix = await geometry(mark)

  await seek(track, 0.48)
  await expect.poll(async () => (await geometry(mark))[2]).toBeLessThan(16)
  const moving = await geometry(mark)
  expect(difference(moving, matrix)).toBeGreaterThan(8)
  await expect(sequence.locator('[data-story-plot]')).toBeInViewport()

  await seek(track, 0.97)
  await expect(cue).toHaveCSS('opacity', '1')
  const bars = await geometry(mark)
  const june = await geometry(sequence.locator('[data-story-mark="5:operations"]'))
  expect(june[3]).toBeGreaterThan(bars[3])
  expect(difference(bars, moving)).toBeGreaterThan(8)
  expect(difference(bars, matrix)).toBeGreaterThan(8)
  const result = stage.locator('[data-story-result]')
  await expect(result).toContainText(/\+6\b/)
  await expect(result).toContainText(/\+25\s*%/)

  const work = article(page)
  await work.locator('summary').filter({ hasText: /^Try a sample report$/ }).press('Enter')
  const category = work.getByRole('combobox', { name: 'Report category' })
  const period = work.getByRole('combobox', { name: 'Reporting period' })
  await category.selectOption('quality')
  await period.selectOption('firstQuarter')
  const reportTable = work.getByRole('table', { name: 'Monthly data', exact: true })
  const selectedRow = reportTable.getByRole('row', { name: /January/ })
  await expect(selectedRow).toContainText('72')
  await expect(reportTable.getByRole('row', { name: /April/ })).toHaveCount(0)

  for (let pass = 0; pass < 2; pass++) {
    await seek(track, 0.48)
    await expect.poll(async () => difference(await geometry(mark), moving)).toBeLessThan(1)
    await expect(cue).toHaveCSS('opacity', '0')
    await seek(track, -0.1)
    await expect.poll(async () => difference(await geometry(mark), matrix)).toBeLessThan(1)
    await seek(track, 0.97)
    await expect.poll(async () => difference(await geometry(mark), bars)).toBeLessThan(1)
    await expect(cue).toHaveCSS('opacity', '1')
  }
  expect(await originalMark.evaluate(node => node.isConnected)).toBe(true)
  await expect(category).toHaveValue('quality')
  await expect(period).toHaveValue('firstQuarter')
  await expect(selectedRow).toContainText('72')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(stage).toHaveCount(0)
  await expect(sequence.getByRole('table', { name: 'Reporting coverage and counts' })).toBeVisible()
  await expect(category).toHaveValue('quality')
  await expect(period).toHaveValue('firstQuarter')

  await page.setViewportSize({ width: 1080, height: 1920 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(sequence).toHaveAttribute('data-scroll-story', 'false')
  await expect(sequence.locator('[data-story-result]')).toContainText(/\+25\s*%/)
})

test.describe('Mede story on touch', () => {
  test.use({ viewport: { width: 390, height: 750 }, isMobile: true, hasTouch: true })

  test('shows equivalent Serbian data in dark mode and keeps the sample report usable with reduced motion', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await page.goto('./#work-mede')
    await page.getByRole('switch', { name: 'Dark theme' }).tap()
    await page.getByRole('switch', { name: 'EN / SR, Serbian language' }).tap()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('html')).toHaveAttribute('lang', 'sr')

    const sequence = story(page)
    const coverage = sequence.getByRole('table', { name: 'Pokrivenost izveštaja i vrednosti' })
    await expect(coverage).toBeVisible()
    await expect(coverage).toContainText(/jan/i)
    await expect(coverage.getByRole('cell', { name: 'Nema podatka', exact: true })).toHaveCount(3)
    await expect(coverage.getByRole('row', { name: /april/i }).getByRole('cell', { name: '24', exact: true })).toBeVisible()
    await expect(coverage.getByRole('row', { name: /jun/i }).getByRole('cell', { name: '30', exact: true })).toBeVisible()
    await expect(sequence.locator('[data-story-result]').getByText(/\+25\s*%/)).toBeVisible()
    await expect(sequence.locator('[data-story-plot]')).toBeVisible()
    const mark = april(sequence)
    const initial = await geometry(mark)
    await sequence.evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await expect.poll(() => geometry(mark)).toEqual(initial)
    await sequence.evaluate(node => node.scrollIntoView({ block: 'end', behavior: 'instant' }))
    await expect.poll(() => geometry(mark)).toEqual(initial)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

    const work = article(page)
    const reportToggle = work.locator('summary').filter({ hasText: /^Isprobaj primer izveštaja$/ })
    await sequence.getByRole('link', { name: 'Pređi na probni izveštaj' }).tap()
    await expect(page).toHaveURL(/#mede-sample-report$/)
    await expect(reportToggle).toBeInViewport()
    await reportToggle.tap()
    await work.getByRole('combobox', { name: 'Kategorija izveštaja' }).selectOption('operations')
    await work.getByRole('combobox', { name: 'Period izveštaja' }).selectOption('secondQuarter')
    const table = work.getByRole('table', { name: 'Mesečni podaci', exact: true })
    await expect(table.getByRole('row', { name: /april/i })).toContainText('24')
    await expect(table.getByRole('row', { name: /jun/i })).toContainText('30')
  })
})
