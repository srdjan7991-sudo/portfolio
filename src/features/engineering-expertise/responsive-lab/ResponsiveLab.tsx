import { motion } from 'motion/react'
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLanguage } from '../../../i18n/language'
import './ResponsiveLab.css'

const filters = ['all', 'open', 'resolved'] as const
type Filter = typeof filters[number]
type Layout = 'fixed' | 'adaptive'

// Synthetic review records grouped by week and status.
const weeks = [
  { open: 5, resolved: 8 },
  { open: 3, resolved: 6 },
  { open: 8, resolved: 9 },
  { open: 4, resolved: 7 },
  { open: 7, resolved: 12 },
  { open: 10, resolved: 5 },
] as const
const highestCount = Math.max(...weeks.map(({ open, resolved }) => open + resolved))
const smallestWidth = 184
const narrowWidth = 244
const wideWidth = 720
const sectionTransition = { duration: 0.32, ease: [0.22, 1, 0.36, 1] } as const
const numberFormats = { en: new Intl.NumberFormat('en'), sr: new Intl.NumberFormat('sr') }

const messages = {
  en: {
    width: 'Preview width',
    narrow: 'Narrow',
    wide: 'Wide',
    behavior: 'Toolbar layout',
    fixed: 'Fixed row',
    adaptive: 'Adaptive layout',
    longLabels: 'Long labels',
    report: 'Weekly review report',
    sample: 'Sample data',
    filter: 'Filter review records',
    filters: { all: 'All', open: 'Open', resolved: 'Resolved' },
    expanded: { all: 'All review statuses', open: 'Open and awaiting a review', resolved: 'Resolved and ready for release' },
    matches: 'Matching records',
    chart: 'Records per week',
    results: 'Breakdown by week',
    week: 'Week',
    weekAbbreviation: 'W',
    fits: 'All controls fit',
    overflow: (pixels: number) => `${pixels} px overflow`,
    explanation: {
      adaptive: 'The toolbar wraps as space runs out. The report columns follow the width of the preview.',
      fixed: 'The toolbar keeps one row. Drag the scrollbar or tab through the controls to reach the rest.',
    },
  },
  sr: {
    width: 'Širina prikaza',
    narrow: 'Usko',
    wide: 'Široko',
    behavior: 'Raspored alatne trake',
    fixed: 'Fiksni red',
    adaptive: 'Prilagodljivi raspored',
    longLabels: 'Dugačke oznake',
    report: 'Nedeljni pregled provera',
    sample: 'Primer podataka',
    filter: 'Filtriraj zapise o proverama',
    filters: { all: 'Sve', open: 'Otvorene', resolved: 'Rešene' },
    expanded: {
      all: 'Svi statusi provera',
      open: 'Otvorene stavke koje čekaju proveru',
      resolved: 'Rešene stavke spremne za objavu',
    },
    matches: 'Pronađeni zapisi',
    chart: 'Zapisi po nedelji',
    results: 'Pregled po nedeljama',
    week: 'Nedelja',
    weekAbbreviation: 'N',
    fits: 'Sve kontrole staju',
    overflow: (pixels: number) => `${pixels} px izvan prikaza`,
    explanation: {
      adaptive: 'Alatna traka prelazi u novi red kad ponestane prostora. Kolone izveštaja prate širinu prikaza.',
      fixed: 'Alatna traka ostaje u jednom redu. Koristi klizač trake ili taster Tab da dođeš do ostalih kontrola.',
    },
  },
}

export function ResponsiveLab({ reducedMotion }: { reducedMotion: boolean }) {
  const { language } = useLanguage()
  const copy = messages[language]
  const widthId = useId()
  const titleId = useId()
  const available = useRef<HTMLDivElement>(null)
  const preview = useRef<HTMLDivElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const toolbarRow = useRef<HTMLFieldSetElement>(null)
  const [requestedWidth, setRequestedWidth] = useState(590)
  const [layout, setLayout] = useState<Layout>('adaptive')
  const [longLabels, setLongLabels] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [dimensions, setDimensions] = useState({ available: wideWidth, width: 0, overflow: 0 })

  const maximum = Math.max(1, Math.min(wideWidth, dimensions.available))
  const minimum = Math.min(smallestWidth, maximum)
  const width = Math.min(requestedWidth, maximum)
  const number = numberFormats[language]
  const readings = weeks.map(({ open, resolved }) => filter === 'all' ? open + resolved : filter === 'open' ? open : resolved)
  const total = readings.reduce((sum, value) => sum + value, 0)

  const measure = useCallback(() => {
    const area = available.current
    const frame = preview.current
    const controls = toolbar.current
    if (!area || !frame || !controls) return
    const next = {
      available: area.clientWidth,
      width: frame.offsetWidth,
      overflow: Math.max(0, controls.scrollWidth - controls.clientWidth),
    }
    setDimensions(previous =>
      previous.available === next.available && previous.width === next.width && previous.overflow === next.overflow
        ? previous
        : next,
    )
  }, [])

  useLayoutEffect(() => {
    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const resize = new ResizeObserver(measure)
    for (const { current } of [available, preview, toolbar, toolbarRow]) {
      if (current) resize.observe(current)
    }
    return () => resize.disconnect()
  }, [measure])

  useLayoutEffect(measure, [measure, width, layout, longLabels, language])

  return (
    <div className="responsive-lab" data-responsive-lab>
      <div className="responsive-lab-controls">
        <div className="responsive-lab-width">
          <label htmlFor={widthId}>{copy.width}</label>
          <span className="responsive-lab-reading">{number.format(dimensions.width || width)} px</span>
          <input id={widthId} type="range" min={minimum} max={maximum} value={width}
            disabled={maximum === minimum} onChange={event => setRequestedWidth(event.currentTarget.valueAsNumber)}
            aria-valuetext={`${number.format(width)} px`} />
          <div className="engineer-demo-controls">
            <button type="button" className="engineer-demo-button" disabled={maximum === minimum}
              onClick={() => setRequestedWidth(Math.min(narrowWidth, Math.round(minimum + (maximum - minimum) / 3)))}>{copy.narrow}</button>
            <button type="button" className="engineer-demo-button" disabled={maximum === minimum}
              onClick={() => setRequestedWidth(wideWidth)}>{copy.wide}</button>
          </div>
        </div>
        <div className="responsive-lab-options">
          <fieldset className="engineer-demo-controls" aria-label={copy.behavior}>
            {(['fixed', 'adaptive'] as const).map(option => (
              <button type="button" className="engineer-demo-button" key={option} aria-pressed={layout === option}
                onClick={() => { setLayout(option); if (toolbar.current) toolbar.current.scrollLeft = 0 }}>
                {copy[option]}
              </button>
            ))}
          </fieldset>
          <label className="engineer-demo-check">
            <input type="checkbox" checked={longLabels} onChange={event => setLongLabels(event.currentTarget.checked)} />
            {copy.longLabels}
          </label>
        </div>
      </div>
      <div className="responsive-lab-bench">
        <div ref={available} className="responsive-lab-stage">
          <div className="responsive-lab-frame" style={{ '--preview-width': `${width}px` } as CSSProperties}>
            <div className="responsive-lab-ruler" aria-hidden="true" />
            <div ref={preview} className="responsive-lab-viewport" data-demo-viewport
              data-layout-mode={layout} data-overflow={dimensions.overflow > 0}>
              <section className="responsive-lab-report" aria-labelledby={titleId}>
                <div className="responsive-lab-title">
                  <h6 id={titleId}>{copy.report}</h6>
                  <span>{copy.sample}</span>
                </div>
                <div ref={toolbar} className="responsive-lab-toolbar" data-demo-toolbar>
                  <fieldset ref={toolbarRow} className="engineer-demo-controls responsive-lab-filter-row" aria-label={copy.filter}>
                    {filters.map(option => (
                      <button type="button" className="engineer-demo-button" key={option}
                        aria-pressed={filter === option} onClick={() => setFilter(option)}>
                        {copy[longLabels ? 'expanded' : 'filters'][option]}
                      </button>
                    ))}
                  </fieldset>
                </div>
                <div className="responsive-lab-data">
                  <motion.div className="responsive-lab-chart" data-demo-chart
                    layout={reducedMotion ? false : 'position'} transition={sectionTransition}>
                    <output className="responsive-lab-total"><strong>{number.format(total)}</strong> {copy.matches}</output>
                    <ul aria-label={copy.chart}>
                      {readings.map((reading, week) => (
                        <li key={week}>
                          <span className="visually-hidden">{copy.week} {week + 1}. {number.format(reading)}</span>
                          <div className="responsive-lab-plot" aria-hidden="true"><div data-demo-bar
                            className="responsive-lab-bar" style={{ '--bar-level': reading / highestCount } as CSSProperties} /></div>
                          <span aria-hidden="true">{copy.weekAbbreviation}{week + 1}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                  <motion.div className="responsive-lab-results" data-demo-results
                    layout={reducedMotion ? false : 'position'} transition={sectionTransition}>
                    <h6>{copy.results}</h6>
                    <dl>
                      {readings.map((reading, week) => (
                        <div key={week}><dt>{copy.week} {week + 1}</dt><dd>{number.format(reading)}</dd></div>
                      ))}
                    </dl>
                  </motion.div>
                </div>
              </section>
            </div>
          </div>
        </div>
        <div className="responsive-lab-inspector">
          <p className="responsive-lab-fit" data-layout-overflow={dimensions.overflow}>
            {dimensions.overflow ? copy.overflow(dimensions.overflow) : copy.fits}
          </p>
          <p>{copy.explanation[layout]}</p>
        </div>
      </div>
    </div>
  )
}
