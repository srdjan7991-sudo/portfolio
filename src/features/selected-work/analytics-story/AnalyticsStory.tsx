import { motion, useScroll, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useLanguage } from '../../../i18n/language'
import { compareReportCounts, defaultReportFilters, reportSeries, reportYear, summarizeReport } from '../analyticsReport'
import { reportContextCopy } from '../reportContextCopy'
import { AnalyticsStoryPlot, storyComparisonMonths, storyComparisonSeries, storyComparisonStart } from './AnalyticsStoryPlot'
import type { StoryPlotRow } from './AnalyticsStoryPlot'
import styles from './AnalyticsStory.module.css'

// Keep the measured track longer than the gap between its viewport offsets.
const motionQuery = '(min-width: 64rem) and (min-height: 43rem) and (max-height: 78rem) and (prefers-reduced-motion: no-preference)'
const { months } = summarizeReport(defaultReportFilters)
const [from, to] = storyComparisonMonths.map(month =>
  months.find(row => row.month === month)?.points[storyComparisonSeries]?.count ?? null)
const comparison = compareReportCounts(from, to)

const messages = {
  en: {
    title: 'From data to decision',
    source: 'Synthetic report data',
    intro: 'Follow the same observations from a coverage grid to a chart and a comparison across months.',
    scrollHint: 'Scroll to follow the data',
    skip: 'Skip to the sample report',
    coverage: 'Read the coverage',
    coverageDetail: 'Each mark is a category and month. A dashed outline means the value was not reported.',
    table: 'Reporting coverage and counts',
    grouping: 'Group by month',
    groupingDetail: 'The same observations become bars. A shared scale makes the three categories comparable.',
    comparison: 'Compare April and June',
    comparisonDetail: 'Use the April Operations count as the baseline and compare it with June.',
    chart: 'Monthly observations',
    legend: 'Report categories',
    noComparison: 'Comparison unavailable',
  },
  sr: {
    title: 'Od podataka do odluke',
    source: 'Sintetički podaci izveštaja',
    intro: 'Prati iste vrednosti od pregleda pokrivenosti do grafikona i poređenja dva meseca.',
    scrollHint: 'Skroluj da pratiš podatke',
    skip: 'Pređi na probni izveštaj',
    coverage: 'Proveri pokrivenost',
    coverageDetail: 'Svaka oznaka predstavlja kategoriju i mesec. Isprekidani okvir znači da nema podatka.',
    table: 'Pokrivenost izveštaja i vrednosti',
    grouping: 'Grupiši po mesecu',
    groupingDetail: 'Iste vrednosti postaju stubovi. Zajednička skala olakšava poređenje tri kategorije.',
    comparison: 'Poređenje aprila i juna',
    comparisonDetail: 'Uporedi broj operativnih izveštaja u junu sa aprilom kao osnovom.',
    chart: 'Vrednosti po mesecima',
    legend: 'Kategorije izveštaja',
    noComparison: 'Poređenje nije dostupno',
  },
}

type StoryCopy = typeof messages.en
type ReportCopy = ReturnType<typeof useLanguage>['text']['work']['report']
type StoryData = ReturnType<typeof useStoryData>

function useStoryData() {
  const { language, text: { work: { report } } } = useLanguage()
  return useMemo(() => {
    const locale = language === 'sr' ? 'sr-Latn-RS' : 'en-US'
    const date = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
    const shortDate = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
    const number = new Intl.NumberFormat(locale)
    const change = new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' })
    const percent = new Intl.NumberFormat(locale, { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1 })
    return {
      rows: months.map((row): StoryPlotRow => ({
        ...row,
        label: date.format(Date.UTC(reportYear, row.month)),
        shortLabel: shortDate.format(Date.UTC(reportYear, row.month)),
      })),
      count: (value: number | null) => value === null ? '—' : number.format(value),
      comparisonDates: storyComparisonMonths.map(month => date.format(Date.UTC(reportYear, month))),
      change: comparison ? change.format(comparison.amount) : null,
      percent: comparison?.rate == null ? null : percent.format(comparison.rate),
      report,
      copy: messages[language],
      missing: reportContextCopy[language].missing,
    }
  }, [language, report])
}

function useScrollAnimation(track: RefObject<HTMLDivElement | null>) {
  const subscribe = useCallback((change: () => void) => {
    const media = window.matchMedia?.(motionQuery)
    const group = track.current?.closest('.portfolio-order-group')
    const observer = group && typeof MutationObserver === 'function' ? new MutationObserver(change) : null
    if (observer && group) observer.observe(group, { attributes: true, attributeFilter: ['data-editing'] })
    media?.addEventListener?.('change', change)
    return () => {
      media?.removeEventListener?.('change', change)
      observer?.disconnect()
    }
  }, [track])
  return useSyncExternalStore(subscribe, () =>
    (window.matchMedia?.(motionQuery).matches ?? false) && !track.current?.closest('[data-editing]'),
  () => false)
}

function CoverageTable({ data }: { data: StoryData }) {
  const { rows, report, copy, count, missing } = data
  return (
    <table className={styles.coverageTable}>
      <caption className="visually-hidden">{copy.table}</caption>
      <thead>
        <tr>
          <th scope="col">{report.month}</th>
          {reportSeries.map(series => (
            <th scope="col" key={series} aria-label={report.categories[series]} data-series={series}>
              {report.shortCategories[series]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.month}>
            <th scope="row" aria-label={row.label}>{row.shortLabel}</th>
            {reportSeries.map(series => {
              const point = row.points[series]
              return <td key={series} data-series={series} data-missing={point === null}
                aria-label={point === null ? missing : undefined}>{count(point?.count ?? null)}</td>
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function SeriesLegend({ copy, report }: { copy: StoryCopy; report: ReportCopy }) {
  return (
    <ul className={styles.legend} aria-label={copy.legend}>
      {reportSeries.map(series => <li key={series} data-series={series}>{report.categories[series]}</li>)}
    </ul>
  )
}

function Comparison({ data }: { data: StoryData }) {
  const { report, copy, comparisonDates, count, change, percent } = data
  return (
    <div className={styles.comparison} data-story-result>
      <p>{report.categories[storyComparisonSeries]}</p>
      {change ? (
        <div className={styles.comparisonValues}>
          <div><span>{comparisonDates[0]}</span><strong>{count(from)}</strong></div>
          <span className={styles.comparisonArrow} aria-hidden="true">→</span>
          <div><span>{comparisonDates[1]}</span><strong>{count(to)}</strong></div>
          <p className={styles.delta}><strong>{change}</strong>{percent && <span>{percent}</span>}</p>
        </div>
      ) : <p>{copy.noComparison}</p>}
    </div>
  )
}

function PlotCard({ data, progress }: { data: StoryData; progress?: MotionValue<number> }) {
  return (
    <figure className={styles.plotCard} aria-label={data.copy.chart}>
      <AnalyticsStoryPlot rows={data.rows} labels={data.report.categories} progress={progress} />
      <figcaption><SeriesLegend copy={data.copy} report={data.report} /></figcaption>
    </figure>
  )
}

function Chapters({ data, progress }: { data: StoryData; progress?: MotionValue<number> }) {
  const { copy } = data
  return (
    <ol className={styles.chapters}>
      <Chapter title={copy.coverage} description={copy.coverageDetail} progress={progress} phase={0}>
        <div className={progress ? 'visually-hidden' : styles.staticCard}><CoverageTable data={data} /></div>
      </Chapter>
      <Chapter title={copy.grouping} description={copy.groupingDetail} progress={progress} phase={1}>
        {!progress && <PlotCard data={data} />}
      </Chapter>
      <Chapter title={copy.comparison} description={copy.comparisonDetail} progress={progress} phase={2}>
        {!progress && <Comparison data={data} />}
      </Chapter>
    </ol>
  )
}

const chapterStarts = [0, 0.27, storyComparisonStart, 1]

function Chapter({ title, description, progress, phase, children }: {
  title: string
  description: string
  progress?: MotionValue<number>
  phase: 0 | 1 | 2
  children: ReactNode
}) {
  return (
    <li className={styles.chapter}>
      {progress && <ChapterAccent progress={progress} phase={phase} />}
      <h5>{title}</h5>
      <p>{description}</p>
      {children}
    </li>
  )
}

function ChapterAccent({ progress, phase }: { progress: MotionValue<number>; phase: 0 | 1 | 2 }) {
  const opacity = useTransform(progress, value => {
    const start = chapterStarts[phase]
    const end = chapterStarts[phase + 1]
    const fadeIn = phase === 0 ? 1 : (value - start + 0.04) / 0.08
    const fadeOut = phase === 2 ? 1 : (end - value + 0.04) / 0.08
    return Math.max(0, Math.min(1, fadeIn, fadeOut))
  })
  return <motion.span className={styles.chapterAccent} style={{ opacity }} aria-hidden="true" />
}

function AnimatedStory({ data, track }: { data: StoryData; track: RefObject<HTMLDivElement | null> }) {
  const { scrollYProgress } = useScroll({ target: track, offset: ['start 18%', 'end 72%'] })
  const comparisonOpacity = useTransform(scrollYProgress, [storyComparisonStart, 0.85], [0, 1])
  const comparisonY = useTransform(scrollYProgress, [storyComparisonStart, 0.85], [7, 0])

  return (
    <div className={styles.stage} data-mede-story-stage>
      <div className={styles.narration}>
        <p className={styles.scrollHint}>{data.copy.scrollHint}</p>
        <Chapters data={data} progress={scrollYProgress} />
        <motion.div className={styles.progress} style={{ scaleX: scrollYProgress }} aria-hidden="true" />
      </div>
      <div className={styles.visual}>
        <PlotCard data={data} progress={scrollYProgress} />
        <motion.div className={styles.animatedComparison} style={{ opacity: comparisonOpacity, y: comparisonY }}>
          <Comparison data={data} />
        </motion.div>
      </div>
    </div>
  )
}

export function AnalyticsStory() {
  const track = useRef<HTMLDivElement>(null)
  const data = useStoryData()
  const animated = useScrollAnimation(track)

  return (
    <section className={styles.story} data-mede-story data-scroll-story={animated}>
      <div className={styles.header}>
        <div>
          <p className={styles.source}>{data.copy.source} <span aria-hidden="true">·</span> {reportYear}</p>
          <h4 id="mede-report-story" tabIndex={-1}>{data.copy.title}</h4>
          <p className={styles.intro}>{data.copy.intro}</p>
        </div>
        <a className={styles.skip} href="#mede-sample-report">{data.copy.skip} <span aria-hidden="true">↓</span></a>
      </div>
      <div className={styles.track} ref={track} data-mede-story-track>
        {animated ? <AnimatedStory data={data} track={track} /> : <Chapters data={data} />}
      </div>
    </section>
  )
}
