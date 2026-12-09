import { motion, useMotionValue, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useId } from 'react'
import { reportScaleMaximum, reportSeries } from '../analyticsReport'
import type { ReportPoint, ReportSeries } from '../analyticsReport'

export type StoryPlotRow = Readonly<{
  month: number
  label: string
  shortLabel: string
  points: Readonly<Record<ReportSeries, ReportPoint | null>>
}>

export const storyComparisonMonths = [3, 5] as const
export const storyComparisonSeries = 'operations'
export const storyComparisonStart = 0.68

type Rect = Readonly<{ x: number; y: number; width: number; height: number; radius: number }>
type Mark = Readonly<{
  month: number
  series: ReportSeries
  count: number | null
  featured: boolean
  wait: number
  tile: Rect
  column: Rect
}>

const matrixLeft = 142
const plotRight = 690
const plotTop = 42
const plotBottom = 250
const fullChart = 0.65
const gridValues = [0, 1, 2, 3, 4].map(part => reportScaleMaximum * part / 4)

function plotY(count: number) {
  return plotBottom - count / reportScaleMaximum * (plotBottom - plotTop)
}

function seriesColor(series: ReportSeries) {
  return `var(--story-${series}, var(--accent))`
}

function easeRange(progress: number, start: number, end: number) {
  const amount = Math.max(0, Math.min(1, (progress - start) / (end - start)))
  return amount * amount * (3 - 2 * amount)
}

function shift(from: number, to: number, amount: number) {
  return from + (to - from) * amount
}

function interpolateRect(from: Rect, to: Rect, amount: number): Rect {
  return {
    x: shift(from.x, to.x, amount),
    y: shift(from.y, to.y, amount),
    width: shift(from.width, to.width, amount),
    height: shift(from.height, to.height, amount),
    radius: shift(from.radius, to.radius, amount),
  }
}

function makeMarks(rows: readonly StoryPlotRow[], plotLeft: number): Mark[] {
  const matrixStep = (plotRight - matrixLeft) / rows.length
  const plotStep = (plotRight - plotLeft) / rows.length
  const tileWidth = matrixStep - 12
  const barWidth = Math.min(20, plotStep / 4.5)
  const barStep = barWidth + 4

  return rows.flatMap((row, columnIndex) => reportSeries.map((series, seriesIndex) => {
    const count = row.points[series]?.count ?? null
    // Reported zeroes keep a baseline tick. Missing observations have no bar.
    const y = count === null ? plotBottom : Math.min(plotY(count), plotBottom - 2)
    const groupCenter = plotLeft + (columnIndex + 0.5) * plotStep
    return {
      month: row.month,
      series,
      count,
      featured: series === storyComparisonSeries && storyComparisonMonths.some(month => month === row.month),
      wait: (columnIndex + seriesIndex) * 0.006,
      tile: {
        x: matrixLeft + columnIndex * matrixStep + 6,
        y: 66 + seriesIndex * 61,
        width: tileWidth,
        height: 44,
        radius: 5,
      },
      column: {
        x: groupCenter + (seriesIndex - 1) * barStep - barWidth / 2,
        y, width: barWidth, height: plotBottom - y, radius: 2,
      },
    }
  }))
}

function StoryMark({ mark, progress, stripe }: { mark: Mark; progress: MotionValue<number>; stripe: string }) {
  const { tile, column, series, count, featured, wait } = mark
  const missing = count === null
  const tileToken: Rect = { x: tile.x + (tile.width - 11) / 2, y: tile.y + (tile.height - 11) / 2, width: 11, height: 11, radius: 3 }
  const barToken: Rect = { x: column.x + (column.width - 11) / 2, y: plotBottom - 11, width: 11, height: 11, radius: 3 }
  const bounds = useTransform(progress, value => {
    if (missing) return tile
    if (value < 0.32 + wait) return interpolateRect(tile, tileToken, easeRange(value, 0.14 + wait, 0.32 + wait))
    if (value < 0.49 + wait) return interpolateRect(tileToken, barToken, easeRange(value, 0.32 + wait, 0.49 + wait))
    return interpolateRect(barToken, column, easeRange(value, 0.49 + wait, fullChart))
  })
  const x = useTransform(bounds, value => value.x)
  const y = useTransform(bounds, value => value.y)
  const width = useTransform(bounds, value => value.width)
  const height = useTransform(bounds, value => value.height)
  const radius = useTransform(bounds, value => value.radius)
  const opacity = useTransform(progress, value => missing
    ? 1 - easeRange(value, 0.14 + wait, 0.38)
    : featured ? 1 : 1 - 0.76 * easeRange(value, storyComparisonStart, 0.87))
  const fillOpacity = useTransform(progress, value => (
    series === 'operations' ? 0.13 + 0.72 * easeRange(value, storyComparisonStart, 0.88)
      : 0.16 + 0.84 * easeRange(value, 0.16 + wait, 0.35 + wait)
  ))
  const textOpacity = useTransform(progress, value => missing
    ? 1 - easeRange(value, 0.14 + wait, 0.38)
    : 1 - easeRange(value, 0.13 + wait, 0.24 + wait))
  const color = seriesColor(series)

  return (
    <g data-story-series={series}>
      <motion.rect data-story-mark={`${mark.month}:${series}`} data-missing={missing}
        x={x} y={y} width={width} height={height} rx={radius}
        fill={missing ? 'none' : series === 'utilization' ? `url(#${stripe})` : color}
        fillOpacity={fillOpacity} stroke={missing ? 'var(--quiet)' : color}
        strokeWidth={missing ? 1 : 1.4} strokeDasharray={missing ? '4 4' : undefined}
        style={{ opacity }} />
      <motion.text x={tile.x + tile.width / 2} y={tile.y + tile.height / 2} dominantBaseline="central"
        textAnchor="middle" fill={missing ? 'var(--muted)' : 'var(--ink)'} fontSize="18"
        style={{ opacity: textOpacity }}>{count ?? '—'}</motion.text>
    </g>
  )
}

function PlotComparison({ pair, progress }: { pair: readonly Mark[]; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, value => easeRange(value, 0.7, 0.93))
  const draw = useTransform(progress, value => easeRange(value, 0.7, 0.91))
  const [earlier, later] = pair
  if (!earlier || !later || earlier.count === null || later.count === null) return null
  const fromX = earlier.column.x + earlier.column.width / 2
  const toX = later.column.x + later.column.width / 2
  const bracketY = Math.max(plotTop + 32, Math.min(earlier.column.y, later.column.y) - 52)
  const accent = seriesColor(storyComparisonSeries)

  return (
    <motion.g data-story-comparison style={{ opacity }}>
      <motion.path d={`M${fromX} ${earlier.column.y}V${bracketY}H${toX}V${later.column.y}`}
        fill="none" stroke={accent} strokeWidth="1.75" pathLength={draw} />
      <circle cx={fromX} cy={earlier.column.y} r="4" fill={accent} />
      <circle cx={toX} cy={later.column.y} r="4" fill={accent} />
      <text x={fromX} y={bracketY - 10} fill="var(--ink)" fontSize="23" textAnchor="middle">{earlier.count}</text>
      <text x={toX} y={bracketY - 10} fill="var(--ink)" fontSize="23" textAnchor="middle">{later.count}</text>
    </motion.g>
  )
}

export function AnalyticsStoryPlot({ rows, labels, progress }: {
  rows: readonly StoryPlotRow[]
  labels: Readonly<Record<ReportSeries, string>>
  progress?: MotionValue<number>
}) {
  const stripe = useId()
  const still = useMotionValue(fullChart)
  const position = progress ?? still
  const coverageOpacity = useTransform(position, value => 1 - easeRange(value, 0.17, 0.38))
  const chartOpacity = useTransform(position, value => easeRange(value, 0.35, 0.61))
  const plotLeft = progress ? 52 : 67
  const marks = makeMarks(rows, plotLeft)
  const matrixStep = (plotRight - matrixLeft) / rows.length
  const plotStep = (plotRight - plotLeft) / rows.length

  return (
    <svg data-story-plot viewBox="0 0 720 306" aria-hidden="true" focusable="false"
      style={{ fontFamily: 'var(--mono)', fontVariantNumeric: 'tabular-nums' }}>
      <defs>
        <pattern id={stripe} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
          <rect width="8" height="8" fill={seriesColor('utilization')} />
          <path d="M1 0V8" stroke="var(--surface)" strokeOpacity="0.72" strokeWidth="2.5" />
        </pattern>
      </defs>
      <motion.g style={{ opacity: coverageOpacity }} fill="var(--muted)">
        <path d="M24 58H690M24 120H690M24 180H690M24 241H690" stroke="var(--line)" />
        {rows.map((row, index) => (
          <text key={row.month} x={matrixLeft + (index + 0.5) * matrixStep} y="42" textAnchor="middle" fontSize="18">
            {row.shortLabel}
          </text>
        ))}
        {reportSeries.map((series, index) => (
          <text key={series} x="24" y={88 + index * 61} dominantBaseline="central" fontSize="14">
            {labels[series]}
          </text>
        ))}
      </motion.g>
      <motion.g style={{ opacity: chartOpacity }} fill="var(--muted)" fontSize={progress ? 21 : 30}>
        {gridValues.map(value => {
          const y = plotY(value)
          return (
            <g key={value}>
              <path d={`M${plotLeft} ${y}H${plotRight}`} stroke={value === 0 ? 'var(--line-glass)' : 'var(--line-soft)'} />
              <text x={plotLeft - 10} y={y} dominantBaseline="central" textAnchor="end">{value}</text>
            </g>
          )
        })}
        {rows.map((row, index) => (
          <text key={row.month} x={plotLeft + (index + 0.5) * plotStep} y="286" textAnchor="middle">{row.shortLabel}</text>
        ))}
      </motion.g>
      {marks.map(mark => <StoryMark key={`${mark.month}:${mark.series}`} mark={mark} stripe={stripe} progress={position} />)}
      {progress && <PlotComparison pair={marks.filter(mark => mark.featured)} progress={position} />}
    </svg>
  )
}
