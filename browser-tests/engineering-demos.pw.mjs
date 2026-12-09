import { expect, test } from '@playwright/test'

const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const responsiveLab = page => page.locator('[data-responsive-lab]')

async function openFrontendConcept(page, concept) {
  await page.goto('./#expertise')
  const section = page.locator('#expertise')
  await section.getByRole('button', { name: /^Frontend Engineering/ }).press('Enter')
  await section.getByRole('tab', { name: concept, exact: true }).press('Enter')
  const panel = section.getByRole('tabpanel', { name: concept, exact: true })
  await expect(panel).toBeVisible()
  return panel
}

async function documentFits(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(await page.evaluate(() => document.documentElement.clientWidth))
}

const measuredWidth = viewport => viewport.evaluate(node => node.getBoundingClientRect().width)
const measuredOverflow = toolbar => toolbar.evaluate(node => node.scrollWidth - node.clientWidth)
const metric = (lane, name) => lane.locator(`[data-performance-metric="${name}"]`)
const resultsAreStacked = lab => lab.evaluate(node => {
  const chart = node.querySelector('[data-demo-chart]').getBoundingClientRect()
  const results = node.querySelector('[data-demo-results]').getBoundingClientRect()
  return results.top >= chart.bottom
})
const hasBarTransition = lab => lab.locator('[data-demo-bar]').first().evaluate(node =>
  getComputedStyle(node).transitionDuration.split(',').some(duration => parseFloat(duration) > 0))

test('launches both labs directly from the index and restores focus on return', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./#expertise')
  const section = page.locator('#expertise')
  const layout = button(section, 'Compare layouts')
  const execution = button(section, 'Compare execution')
  const back = button(section, 'All areas')

  await layout.press('Enter')
  const layoutPanel = section.getByRole('tabpanel', { name: 'Responsive interfaces', exact: true })
  await expect(layoutPanel).toBeFocused()
  await expect(layoutPanel.getByRole('slider', { name: 'Preview width' })).toBeVisible()
  await back.press('Enter')
  await expect(layout).toBeFocused()

  await execution.press('Enter')
  const executionPanel = section.getByRole('tabpanel', { name: 'Performance', exact: true })
  await expect(executionPanel).toBeFocused()
  await expect(button(executionPanel, 'Compare main thread and worker')).toHaveAttribute('aria-expanded', 'true')
  await expect(button(executionPanel, 'Run in worker')).toBeEnabled()
  await expect(executionPanel.locator('[data-performance-state]')).toHaveAttribute('data-performance-state', 'ready')
  await back.press('Enter')
  await expect(execution).toBeFocused()
})

test('resizes the report with the keyboard and contains overflow while retaining the selected filter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openFrontendConcept(page, 'Responsive interfaces')
  const lab = responsiveLab(page)
  const viewport = lab.locator('[data-demo-viewport]')
  const toolbar = lab.locator('[data-demo-toolbar]')
  const width = lab.getByRole('slider', { name: 'Preview width', exact: true })
  const firstWeek = lab.locator('[data-demo-results] dd').first()

  const allRecords = await firstWeek.innerText()
  await button(lab, 'Open').click()
  await expect(firstWeek).not.toHaveText(allRecords)
  const openRecords = await firstWeek.innerText()
  await button(lab, 'Narrow').click()
  await expect.poll(() => resultsAreStacked(lab)).toBe(true)
  const narrow = await measuredWidth(viewport)
  await button(lab, 'Fixed row').click()
  await lab.getByRole('checkbox', { name: 'Long labels', exact: true }).check()
  await expect.poll(() => measuredOverflow(toolbar)).toBeGreaterThan(0)
  await expect(lab.locator('[data-layout-overflow]')).toHaveAttribute('data-layout-overflow', /^[1-9]\d*$/)
  await documentFits(page)

  await button(lab, 'Adaptive layout').press('Enter')
  await expect.poll(() => measuredOverflow(toolbar)).toBe(0)
  await expect(lab.locator('[data-layout-overflow]')).toHaveAttribute('data-layout-overflow', '0')
  await width.press('End')
  await expect(width).toBeFocused()
  await expect.poll(() => measuredWidth(viewport)).toBeGreaterThan(narrow + 100)
  await expect.poll(() => resultsAreStacked(lab)).toBe(false)
  await lab.getByRole('checkbox', { name: 'Long labels', exact: true }).uncheck()
  await expect(button(lab, 'Open')).toHaveAttribute('aria-pressed', 'true')
  await expect(firstWeek).toHaveText(openRecords)
  expect(await hasBarTransition(lab)).toBe(true)
  await documentFits(page)
})

test('isolates a failed responsive demo download from the other engineering examples', async ({ page }) => {
  await page.route('**/ResponsiveLab-*.js', route => route.abort())
  const panel = await openFrontendConcept(page, 'Responsive interfaces')
  await expect(panel.getByText('The demonstration could not load. Reload the page to try again.', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Component architecture', exact: true }).press('Enter')
  await expect(button(page, 'ReportWorkspace')).toBeVisible()
})

test('performs the same workload locally on the main thread and in a real worker', async ({ page }) => {
  const requests = []
  page.on('request', request => {
    if (new URL(request.url()).pathname.includes('/api/')) requests.push(request.url())
  })
  const panel = await openFrontendConcept(page, 'Performance')
  await expect(panel.getByRole('status')).toHaveText(/Page 1 of 4/)
  const toggle = button(panel, 'Compare main thread and worker')
  await toggle.press('Enter')
  const lab = panel.getByRole('region', { name: 'Main thread vs. Web Worker', exact: true })
  await expect(lab).toBeVisible()
  const workload = lab.getByRole('slider', { name: 'Workload', exact: true })
  const probe = lab.getByRole('slider', { name: 'Move the probe', exact: true })
  const main = lab.getByRole('region', { name: 'Main thread', exact: true })
  const worker = lab.getByRole('region', { name: 'Web Worker', exact: true })
  await workload.press('Home')
  await expect(workload).toHaveValue('0')
  await expect(probe).toBeVisible()

  const workerStarted = page.waitForEvent('worker')
  await button(lab, 'Run in worker').click()
  const before = await probe.inputValue()
  await probe.press('ArrowRight')
  await expect(probe).not.toHaveValue(before)
  await expect(lab.locator('[data-performance-probe]')).toHaveAttribute('data-performance-probe', await probe.inputValue())
  expect(new URL((await workerStarted).url()).origin).toBe(new URL(page.url()).origin)
  const checksum = /^[\da-f]+$/i
  await expect(metric(worker, 'checksum')).toHaveText(checksum)
  await button(lab, 'Run on main thread').press('Enter')
  await expect(lab.getByText('Results match', { exact: true })).toBeVisible()
  const milliseconds = /^\d+(?:\.\d+)?\s*ms$/
  for (const lane of [main, worker]) {
    const compute = metric(lane, 'compute')
    const elapsed = metric(lane, 'elapsed')
    await expect(compute).toHaveText(milliseconds)
    await expect(elapsed).toHaveText(milliseconds)
    await expect(metric(lane, 'frame-gap')).toHaveText(milliseconds)
    const computeTime = parseFloat(await compute.innerText())
    expect(computeTime).toBeGreaterThan(0)
    expect(parseFloat(await elapsed.innerText())).toBeGreaterThanOrEqual(computeTime)
  }
  const mainFrameGap = parseFloat(await metric(main, 'frame-gap').innerText())
  const mainElapsed = parseFloat(await metric(main, 'elapsed').innerText())
  expect(mainFrameGap).toBeGreaterThanOrEqual(mainElapsed)
  await expect(metric(main, 'checksum')).toHaveText(checksum)
  await expect(metric(main, 'checksum')).toHaveText(await metric(worker, 'checksum').innerText())

  await button(lab, 'Reset results').click()
  await expect(metric(main, 'checksum')).toHaveText('—')
  await expect(metric(worker, 'checksum')).toHaveText('—')
  expect(requests).toEqual([])

  await toggle.press('Enter')
  await expect(toggle).toBeFocused()
  await expect(lab).toHaveCount(0)
})

test.describe('engineering labs on touch', () => {
  test.use({ viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true })

  async function enableDarkSerbian(page) {
    await page.getByRole('switch', { name: 'Dark theme', exact: true }).tap()
    await page.getByRole('switch', { name: 'EN / SR, Serbian language', exact: true }).tap()
    await expect(page.locator('html')).toHaveAttribute('lang', 'sr')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  }

  test('keeps report controls and selection usable in Serbian, dark mode and reduced motion', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await openFrontendConcept(page, 'Responsive interfaces')
    const lab = responsiveLab(page)
    await button(lab, 'Resolved').tap()
    await enableDarkSerbian(page)
    await expect(page.getByRole('tabpanel', { name: 'Prilagodljivi interfejsi', exact: true })).toBeVisible()
    await expect(button(lab, 'Rešene')).toHaveAttribute('aria-pressed', 'true')
    await button(lab, 'Fiksni red').tap()
    await lab.getByRole('checkbox', { name: 'Dugačke oznake', exact: true }).tap()
    await expect.poll(() => measuredOverflow(lab.locator('[data-demo-toolbar]'))).toBeGreaterThan(0)
    await button(lab, 'Prilagodljivi raspored').tap()
    await expect.poll(() => measuredOverflow(lab.locator('[data-demo-toolbar]'))).toBe(0)
    await expect(lab.locator('[data-demo-chart]')).toBeVisible()
    await expect(lab.locator('[data-demo-results]')).toBeVisible()
    expect(await hasBarTransition(lab)).toBe(false)
    await documentFits(page)
  })

  test('animates the performance probe and cancels a queued run on touch', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await openFrontendConcept(page, 'Performance')
    await enableDarkSerbian(page)
    await button(page, 'Uporedi glavnu nit i worker').tap()
    const lab = page.getByRole('region', { name: 'Glavna nit i Web Worker', exact: true })
    const sweep = lab.locator('[data-performance-probe] [data-active]')
    const cancel = button(lab, 'Otkaži izvršavanje')
    await expect(lab.getByRole('slider', { name: 'Pomeri pokazivač', exact: true })).toBeVisible()
    await documentFits(page)

    // Hold the run in its actual preparation window so CI timing cannot race cancellation.
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.install({ time: new Date() })
    await page.clock.pauseAt(new Date(Date.now() + 1_000))
    await button(lab, 'Pokreni u workeru').tap()
    await expect(lab).toHaveAttribute('data-performance-state', 'preparing')
    await page.clock.runFor(550)
    await expect(sweep).not.toHaveCSS('opacity', '0')
    const covered = await sweep.evaluate(element => {
      const rail = element.parentElement.getBoundingClientRect()
      return (element.getBoundingClientRect().right - rail.left) / rail.width
    })
    expect(covered).toBeGreaterThan(0.25)
    expect(covered).toBeLessThan(0.75)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(sweep).toHaveCSS('opacity', '0')
    await cancel.tap()
    await page.clock.runFor(1_200)
    await expect(lab.getByRole('status')).toHaveText('Izvršavanje je otkazano.')
    await expect(metric(lab.getByRole('region', { name: 'Web Worker', exact: true }), 'checksum')).toHaveText('—')
    expect(page.workers()).toHaveLength(0)
  })
})
