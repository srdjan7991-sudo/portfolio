import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { LanguageProvider, languageStorageKey } from '../../i18n/language'
import { LanguageSwitch } from '../../i18n/LanguageSwitch'
import { SelectedWork } from './SelectedWork'

afterEach(() => localStorage.removeItem(languageStorageKey))

test('opens from Selected Work and updates table and statistics together', async () => {
  const user = userEvent.setup()
  render(<SelectedWork />)
  const disclosure = screen.getByText('Try a sample report', { selector: 'summary' })
  expect(screen.queryByRole('table', { name: 'Monthly data' })).not.toBeInTheDocument()
  await user.click(disclosure)

  const table = await screen.findByRole('table', { name: 'Monthly data' })
  expect(disclosure).toHaveFocus()
  expect(screen.getByText(/Independent portfolio demo/)).toBeVisible()
  expect(within(table).getAllByRole('row')).toHaveLength(7)
  expect(within(table).getByRole('row', { name: /January 72 48 No data 120 \(partial\)/ })).toBeVisible()
  const chart = screen.getByRole('figure', { name: 'Completed reports by month' })
  expect(within(chart).getAllByRole('button')).toHaveLength(15)
  expect(screen.getByText(/Some categories have no data/)).toBeVisible()
  expect(screen.getByText('1,076', { selector: 'dd' })).toBeVisible()

  await user.selectOptions(screen.getByRole('combobox', { name: 'Reporting period' }), 'secondQuarter')
  expect(within(chart).getAllByRole('button')).toHaveLength(9)
  const category = screen.getByRole('combobox', { name: 'Report category' })
  await user.selectOptions(category, 'operations')

  expect(category).toHaveFocus()
  expect(within(chart).getAllByRole('button')).toHaveLength(3)
  expect(within(table).getAllByRole('columnheader')).toHaveLength(2)
  expect(within(table).getAllByRole('rowheader').map(cell => cell.textContent)).toEqual(['April', 'May', 'June'])
  expect(within(table).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['24', '28', '30'])
  expect(screen.getByText('82', { selector: 'dd' })).toBeVisible()
  expect(screen.getByText('27.3', { selector: 'dd' })).toBeVisible()
  expect(screen.getByText('Completed reports by month')).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent('82 completed reports. 3 of 3 months have data.')

  await user.click(disclosure)
  await user.click(disclosure)
  expect(category).toHaveValue('operations')
  expect(table).toBeVisible()
})

test('shows missing months, then an empty result, and resets both filters in place', async () => {
  const user = userEvent.setup()
  render(<SelectedWork />)
  await user.click(screen.getByText('Try a sample report', { selector: 'summary' }))
  const category = await screen.findByRole('combobox', { name: 'Report category' })
  const period = screen.getByRole('combobox', { name: 'Reporting period' })
  const chart = screen.getByText('Completed reports by month').closest('figure')
  const firstBar = chart?.querySelector<HTMLSpanElement>('span[style]')
  expect(Number.parseFloat(firstBar?.style.height ?? '')).toBeCloseTo(72 / 140 * 100)

  await user.selectOptions(category, 'operations')
  const table = screen.getByRole('table', { name: 'Monthly data' })
  expect(chart?.querySelector('span[style]')).toBe(firstBar)
  expect(firstBar).toHaveStyle({ height: '0%' })
  expect(within(table).getAllByRole('cell', { name: 'No data' })).toHaveLength(3)
  expect(screen.getByText('A dash indicates unavailable category data.')).toBeVisible()
  expect(screen.getByText('3 of 6')).toBeVisible()

  await user.selectOptions(period, 'firstQuarter')
  expect(screen.getByRole('status')).toHaveTextContent('No results for these filters. Try another period or category')
  expect(screen.queryByRole('table', { name: 'Monthly data' })).not.toBeInTheDocument()
  expect(screen.queryAllByRole('figure')).not.toContain(chart)
  expect(screen.queryByText('27.3')).not.toBeInTheDocument()

  const reset = screen.getByRole('button', { name: 'Reset filters' })
  await user.click(reset)
  expect(reset).toHaveFocus()
  expect(period).toHaveValue('firstHalf')
  expect(category).toHaveValue('all')
  expect(screen.getByRole('table', { name: 'Monthly data' })).toBeVisible()
  expect(screen.getByText('Completed reports by month').closest('figure')).toBe(chart)
  expect(chart?.querySelector('span[style]')).toBe(firstBar)
  expect(Number.parseFloat(firstBar?.style.height ?? '')).toBeCloseTo(72 / 140 * 100)
  expect(screen.getByRole('status')).toHaveTextContent('1,076 completed reports.')
})

test('localizes the open report without changing either filter', async () => {
  const user = userEvent.setup()
  render(<LanguageProvider><LanguageSwitch /><SelectedWork /></LanguageProvider>)
  await user.click(screen.getByText('Try a sample report', { selector: 'summary' }))
  const period = await screen.findByRole('combobox', { name: 'Reporting period' })
  const category = screen.getByRole('combobox', { name: 'Report category' })
  await user.selectOptions(period, 'secondQuarter')
  await user.selectOptions(category, 'operations')
  await user.click(screen.getByRole('switch', { name: /Serbian language/ }))

  expect(screen.getByRole('combobox', { name: 'Period izveštaja' })).toHaveValue('secondQuarter')
  expect(screen.getByRole('combobox', { name: 'Kategorija izveštaja' })).toHaveValue('operations')
  expect(screen.getByText('Interaktivni primer analitičkog izveštaja')).toBeVisible()
  expect(screen.getByText('27,3', { selector: 'dd' })).toBeVisible()
  const table = screen.getByRole('table', { name: 'Mesečni podaci' })
  expect(within(table).getAllByRole('rowheader').map(cell => cell.textContent)).toEqual(['april', 'maj', 'jun'])
  const may = screen.getByRole('button', { name: /Operacije, maj 2026.*28/ })
  expect(may).toHaveAccessibleDescription(/U odnosu na april 2026.*\+4 \(\+16,7/)
})

test('shows exact values and changes on hover, and dismisses them when leaving or filtering', async () => {
  const user = userEvent.setup()
  render(<SelectedWork />)
  await user.click(screen.getByText('Try a sample report', { selector: 'summary' }))
  const chart = await screen.findByRole('figure', { name: 'Completed reports by month' })
  const period = screen.getByRole('combobox', { name: 'Reporting period' })
  await user.selectOptions(period, 'secondQuarter')
  const bar = within(chart).getByRole('button', { name: 'Quality, April 2026, Completed reports 102' })
  const tip = () => chart.querySelector('[data-open="true"]')
  expect(bar).toHaveAccessibleDescription('Compared with March 2026. +9 (+9.7%)')

  await user.hover(bar)
  expect(tip()).toHaveTextContent('April 2026')
  expect(tip()).toHaveTextContent('102')
  expect(tip()).toHaveTextContent('+9 (+9.7%)')
  await user.hover(within(chart).getByText('Completed reports by month'))
  await waitFor(() => expect(tip()).toBeNull())
  await user.hover(bar)
  await user.unhover(bar)
  expect(tip()).toBeNull()

  const operations = within(chart).getByRole('button', { name: 'Operations, April 2026, Completed reports 24' })
  await user.hover(operations)
  expect(tip()).toHaveTextContent('Compared with March 2026')
  expect(tip()).toHaveTextContent('No previous value')
  await user.selectOptions(period, 'firstHalf')
  await user.selectOptions(period, 'secondQuarter')
  expect(tip()).toBeNull()
})

test('opens the point on keyboard focus, supports activation and Escape, and keeps descriptions available', async () => {
  const user = userEvent.setup()
  render(<SelectedWork />)
  const disclosure = screen.getByText('Try a sample report', { selector: 'summary' })
  await user.click(disclosure)
  const chart = await screen.findByRole('figure', { name: 'Completed reports by month' })
  const january = within(chart).getByRole('button', { name: 'Quality, January 2026, Completed reports 72' })
  expect(january).toHaveAccessibleDescription('Compared with December 2025. No previous value')

  screen.getByRole('button', { name: 'Reset filters' }).focus()
  await user.tab()
  expect(january).toHaveFocus()
  expect(chart.querySelector('[data-open="true"]')).toHaveTextContent('January 2026')
  await user.keyboard('{Escape}')
  expect(chart.querySelector('[data-open="true"]')).toBeNull()
  expect(january).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(chart.querySelector('[data-open="true"]')).toHaveTextContent('Quality')
  const adjacent = within(chart).getByRole('button', { name: 'Utilization, January 2026, Completed reports 48' })
  await user.hover(adjacent)
  expect(chart.querySelector('[data-open="true"]')).toHaveTextContent('Utilization')
  await user.unhover(adjacent)
  expect(january).toHaveFocus()
  expect(chart.querySelector('[data-open="true"]')).toHaveTextContent('Quality')

  await user.click(disclosure)
  await user.click(disclosure)
  expect(chart.querySelector('[data-open="true"]')).toBeNull()
})

test('marks the matching table cell until the reader clears it or changes the report filters', async () => {
  const user = userEvent.setup()
  render(<SelectedWork />)
  await user.click(screen.getByText('Try a sample report', { selector: 'summary' }))
  const table = await screen.findByRole('table', { name: 'Monthly data' })
  const operations = screen.getByRole('button', { name: 'Operations, April 2026, Completed reports 24' })

  operations.focus()
  await user.keyboard('{Enter}{Escape}')
  const april = within(table).getByRole('cell', { name: '24' })
  expect(operations).toHaveAttribute('aria-pressed', 'true')
  expect(april).toHaveAttribute('aria-current', 'true')
  await user.click(april)
  expect(april).toHaveAttribute('aria-current', 'true')

  const caption = within(table).getByText('Monthly data')
  const scrollCaption = vi.fn(() => {
    expect(screen.queryByRole('button', { name: 'Clear selection' })).not.toBeInTheDocument()
    expect(caption).toHaveFocus()
  })
  caption.scrollIntoView = scrollCaption
  await user.click(screen.getByRole('button', { name: 'Clear selection' }))
  expect(april).not.toHaveAttribute('aria-current')
  expect(scrollCaption).toHaveBeenCalledExactlyOnceWith({ block: 'nearest', behavior: 'instant' })

  await user.click(operations)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Report category' }), 'operations')
  expect(operations).toHaveAttribute('aria-pressed', 'false')
  expect(within(table).getByRole('cell', { name: '24' })).not.toHaveAttribute('aria-current')
})

test('maps coverage and compares reported Operations counts on the same scale in both languages', async () => {
  const user = userEvent.setup()
  render(<LanguageProvider><LanguageSwitch /><SelectedWork /></LanguageProvider>)
  const disclosure = screen.getByText('Try a sample report', { selector: 'summary' })
  const report = within(disclosure.parentElement!)
  await user.click(disclosure)
  const coverage = await screen.findByRole('table', { name: 'Coverage by category' })
  const operations = within(coverage).getByRole('rowheader', { name: 'Operations' }).closest('tr')!
  expect(within(operations).getAllByRole('cell', { name: 'Unreported' })).toHaveLength(3)
  expect(within(operations).getAllByRole('cell', { name: 'Reported' })).toHaveLength(3)

  await user.click(screen.getByText('Compare two months', { selector: 'summary' }))
  const category = screen.getByRole('combobox', { name: 'Category to compare' })
  const from = screen.getByRole('combobox', { name: 'Starting month' })
  const to = screen.getByRole('combobox', { name: 'Comparison month' })
  await user.selectOptions(category, 'operations')
  expect(from).toHaveValue('3')
  expect(to).toHaveValue('5')
  expect(screen.getByText('Shared count scale')).toHaveTextContent('0–140')
  expect(screen.getByText('Difference')).toHaveTextContent('+6')
  expect(report.getByText('+25%')).toBeVisible()

  await user.selectOptions(to, '3')
  await user.selectOptions(to, '5')
  await user.selectOptions(from, '0')
  expect(screen.getByText('No value was reported for January 2026 in this category.')).toBeVisible()
  await user.selectOptions(from, '5')
  expect(screen.getByText('Choose two different months.')).toBeVisible()
  await user.selectOptions(from, '3')
  await user.click(screen.getByRole('switch', { name: /Serbian language/ }))
  expect(screen.getByRole('combobox', { name: 'Kategorija za poređenje' })).toHaveValue('operations')
  expect(screen.getByRole('combobox', { name: 'Početni mesec' })).toHaveValue('3')
  expect(screen.getByRole('combobox', { name: 'Mesec za poređenje' })).toHaveValue('5')
  expect(screen.getByText('Razlika')).toHaveTextContent('+6')
  expect(report.getByText(/\+25\s?%/)).toBeVisible()
})

test.each([
  {
    endpoint: 'Comparison month', month: '3', filter: 'Category to compare', value: 'operations',
    expectedStart: '4', expectedEnd: '3', difference: '-4',
  },
  {
    endpoint: 'Starting month', month: '2', filter: 'Reporting period', value: 'firstQuarter',
    expectedStart: '2', expectedEnd: '1', difference: '-7',
  },
])('keeps the $endpoint distinct from the automatic month after changing $filter', async ({
  endpoint, month, filter, value, expectedStart, expectedEnd, difference,
}) => {
  const user = userEvent.setup()
  render(<SelectedWork />)
  await user.click(screen.getByText('Try a sample report', { selector: 'summary' }))
  await screen.findByRole('table', { name: 'Monthly data' })
  await user.click(screen.getByText('Compare two months', { selector: 'summary' }))

  await user.selectOptions(screen.getByRole('combobox', { name: endpoint }), month)
  await user.selectOptions(screen.getByRole('combobox', { name: filter }), value)

  expect(screen.getByRole('combobox', { name: 'Starting month' })).toHaveValue(expectedStart)
  expect(screen.getByRole('combobox', { name: 'Comparison month' })).toHaveValue(expectedEnd)
  expect(screen.getByText('Difference')).toHaveTextContent(difference)
})
