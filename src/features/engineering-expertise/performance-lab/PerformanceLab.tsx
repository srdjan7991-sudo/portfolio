import { useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useLanguage } from '../../../i18n/language'
import { runModes, usePerformanceTrial } from './usePerformanceTrial'
import type { Measurement, RunMode } from './usePerformanceTrial'
import { sameSummary, workloadSizes } from './workload'
import type { WorkloadSize } from './workload'
import styles from './PerformanceLab.module.css'

const copy = {
  en: {
    title: 'Main thread vs. Web Worker',
    intro: 'Run the same report aggregation in both execution contexts. Move the probe while the browser measures the run.',
    workload: 'Workload', rows: 'synthetic rows', probe: 'Move the probe',
    main: 'Main thread', worker: 'Web Worker',
    runMain: 'Run on main thread', runWorker: 'Run in worker', cancel: 'Cancel run', reset: 'Reset results',
    ready: 'Choose a workload and run either lane.', preparing: 'Run starting. Move the probe now.',
    running: 'Measuring the run…', complete: 'Run measured.', cancelled: 'Run cancelled.',
    match: 'Results match', mismatch: 'Results differ',
    noResult: 'Ready to measure', recorded: 'Measured',
    compute: 'Compute', elapsed: 'Elapsed', frameGap: 'Longest frame gap', frameIntervals: 'Frame intervals',
    checksum: 'Checksum', accepted: 'Accepted rows',
    unavailable: 'Web Workers are unavailable here. You can still measure the main thread.',
    notes: 'How measurements work',
    methods: 'Compute covers the calculation. Elapsed includes worker startup and messaging. Frame gaps are intervals between animation callbacks around the run, including the first callback after the result. Timing varies by device and browser.',
    details: 'Both runs generate identical weighted readings and sum them by group. Matching results have the same accepted row count, group totals and checksum. Preparation is outside the measurement. You can cancel a worker run while it computes. The main thread cannot process cancellation during its brief, time-limited calculation.',
    errors: {
      budget: 'The main-thread run reached its time limit. Try fewer rows.',
      timeout: 'The run timed out. Try a smaller workload.',
      'worker-error': 'The worker could not complete this run. Try again.',
      hidden: 'The tab moved to the background. Run again with the tab visible.',
    },
  },
  sr: {
    title: 'Glavna nit i Web Worker',
    intro: 'Pokreni isti proračun izveštaja u oba okruženja. Pomeraj pokazivač dok pregledač meri izvršavanje.',
    workload: 'Obim proračuna', rows: 'sintetičkih redova', probe: 'Pomeri pokazivač',
    main: 'Glavna nit', worker: 'Web Worker',
    runMain: 'Pokreni na glavnoj niti', runWorker: 'Pokreni u workeru', cancel: 'Otkaži izvršavanje', reset: 'Obriši rezultate',
    ready: 'Izaberi obim i pokreni jedan proračun.', preparing: 'Proračun uskoro počinje. Pomeri pokazivač.',
    running: 'Merenje je u toku…', complete: 'Izvršavanje je izmereno.', cancelled: 'Izvršavanje je otkazano.',
    match: 'Rezultati se podudaraju', mismatch: 'Rezultati se razlikuju',
    noResult: 'Spremno za merenje', recorded: 'Izmereno',
    compute: 'Proračun', elapsed: 'Ukupno vreme', frameGap: 'Najduži razmak između kadrova', frameIntervals: 'Razmaci između kadrova',
    checksum: 'Kontrolni zbir', accepted: 'Prihvaćeni redovi',
    unavailable: 'Web Worker nije dostupan. Možeš da izmeriš rad glavne niti.',
    notes: 'Kako nastaju merenja',
    methods: 'Proračun meri vreme samog računanja. Ukupno vreme obuhvata i pokretanje workera i razmenu poruka. Razmaci se mere između poziva za animacione kadrove oko izvršavanja, uključujući prvi poziv nakon rezultata. Vremena zavise od uređaja i pregledača.',
    details: 'Oba proračuna generišu ista ponderisana očitavanja i sabiraju ih po grupi. Podudarni rezultati imaju isti broj prihvaćenih redova, zbirove po grupama i kontrolni zbir. Priprema prethodi merenju. Proračun u workeru možeš da otkažeš dok traje. Glavna nit ne može da obradi otkazivanje tokom svog kratkog, vremenski ograničenog proračuna.',
    errors: {
      budget: 'Proračun na glavnoj niti dostigao je vremensko ograničenje. Pokušaj sa manje redova.',
      timeout: 'Vreme za izvršavanje je isteklo. Smanji obim proračuna.',
      'worker-error': 'Worker nije završio proračun. Pokušaj ponovo.',
      hidden: 'Kartica je prešla u pozadinu. Pokreni ponovo dok je kartica vidljiva.',
    },
  },
}

type Labels = typeof copy.en
const ticks = [0, 1, 2, 3, 4] as const

function RunLane({ mode, active, measurement, scale, text, number }: {
  mode: RunMode
  active: boolean
  measurement: Measurement | undefined
  scale: number
  text: Labels
  number: Intl.NumberFormat
}) {
  const label = text[mode]
  const milliseconds = (value: number | null | undefined) => value == null ? '—' : `${number.format(value)} ms`
  const width = (value: number) => `${value / scale * 100}%`
  return (
    <section className={styles.lane} aria-label={label} data-performance-lane={mode}
      data-measured={Boolean(measurement)} data-active={active}>
      <div className={styles.laneHeader}>
        <strong>{label}</strong>
        <span>{active ? text.running : measurement ? text.recorded : text.noResult}</span>
      </div>
      <div className={styles.trace} aria-hidden="true">
        <div className={styles.durationLine}>
          {measurement && <span className={styles.elapsedLine} style={{ inlineSize: width(measurement.elapsedMs) }} />}
        </div>
        <div className={styles.durationLine}>
          {measurement && <span className={styles.computeLine} style={{ inlineSize: width(measurement.computeMs) }} />}
        </div>
        <div className={styles.frames}>
          {measurement?.intervals.map(({ startMs, endMs }, index) => {
            const start = Math.max(0, startMs)
            return <span key={endMs} data-alternate={index % 2 === 1}
              style={{ insetInlineStart: width(start), inlineSize: width(endMs - start) }} />
          })}
        </div>
      </div>
      <dl className={styles.metrics}>
        <div><dt>{text.elapsed}</dt><dd data-performance-metric="elapsed">{milliseconds(measurement?.elapsedMs)}</dd></div>
        <div><dt>{text.compute}</dt><dd data-performance-metric="compute">{milliseconds(measurement?.computeMs)}</dd></div>
        <div><dt>{text.frameGap}</dt><dd data-performance-metric="frame-gap">{milliseconds(measurement?.longestGapMs)}</dd></div>
        <div><dt>{text.checksum}</dt><dd data-performance-metric="checksum">{measurement?.summary.checksum ?? '—'}</dd></div>
        <div><dt>{text.accepted}</dt><dd>{measurement ? number.format(measurement.summary.accepted) : '—'}</dd></div>
      </dl>
    </section>
  )
}

export function PerformanceLab() {
  const { language } = useLanguage()
  const text = copy[language]
  const id = useId()
  const sweep = useRef<HTMLSpanElement>(null)
  const { status, results, run, cancel, reset, clearStatus } = usePerformanceTrial(sweep)
  const [sizeIndex, setSizeIndex] = useState(1)
  const [position, setPosition] = useState(31)
  const size: WorkloadSize = workloadSizes[sizeIndex]
  const measurements = results[size]
  const main = measurements?.main
  const worker = measurements?.worker
  const matches = main && worker ? sameSummary(main.summary, worker.summary) : undefined
  const busy = status.kind === 'preparing' || status.kind === 'running'
  const runningMode = busy ? status.mode : undefined
  const workerAvailable = typeof Worker === 'function'
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
  const longest = Math.max(1, main?.observedMs ?? 0, worker?.observedMs ?? 0)
  const scale = Math.ceil(longest / 20) * 20
  const readout = status.kind === 'failure' ? text.errors[status.reason] : text[status.kind]

  return (
    <section className={styles.lab} aria-labelledby={`${id}-title`} data-performance-state={status.kind}>
      <header className={styles.header}>
        <h6 id={`${id}-title`}>{text.title}</h6>
        <p>{text.intro}</p>
      </header>
      <div className={styles.console}>
        <div className={styles.controlGrid}>
          <div className={styles.control}>
            <label htmlFor={`${id}-size`}>{text.workload}</label>
            <span className={styles.value}>{number.format(size)} {text.rows}</span>
            <input id={`${id}-size`} type="range" min="0" max={workloadSizes.length - 1} step="1" value={sizeIndex}
              aria-valuetext={`${number.format(size)} ${text.rows}`} disabled={busy}
              onChange={event => { setSizeIndex(event.currentTarget.valueAsNumber); clearStatus() }} />
          </div>
          <div className={styles.control}>
            <label htmlFor={`${id}-probe`}>{text.probe}</label>
            <span className={styles.value}>{position}%</span>
            <input id={`${id}-probe`} type="range" min="0" max="100" value={position}
              onChange={event => setPosition(event.currentTarget.valueAsNumber)} />
          </div>
        </div>
        <div className={styles.probe} aria-hidden="true" data-performance-probe={position}
          style={{ '--probe-position': `${position}%` } as CSSProperties}>
          <span className={styles.sweep} ref={sweep} data-active={busy} />
          <span className={styles.cursor} />
        </div>
        <div className={styles.actions}>
          <button type="button" className="engineer-demo-button" aria-disabled={busy || undefined}
            onClick={() => run('main', size)}>{text.runMain}</button>
          <button type="button" className="engineer-demo-button" aria-disabled={busy || !workerAvailable || undefined}
            onClick={() => { if (workerAvailable) run('worker', size) }}>{text.runWorker}</button>
          <button type="button" className="engineer-demo-button" aria-disabled={!busy || undefined}
            onClick={cancel}>{text.cancel}</button>
          <button type="button" className="engineer-demo-button" aria-disabled={busy || !measurements || undefined}
            onClick={() => { if (measurements) reset(size) }}>{text.reset}</button>
        </div>
        {!workerAvailable && <p className={styles.note}>{text.unavailable}</p>}
        <output className={styles.status} aria-atomic="true">
          <span>{readout}</span>
          {matches !== undefined && <strong data-match={matches}>{matches ? text.match : text.mismatch}</strong>}
        </output>
      </div>
      <div className={styles.axis} aria-hidden="true" data-ready={Boolean(main || worker)}>
        {ticks.map(tick => <span key={tick}>{number.format(scale * tick / 4)}{tick === 4 ? ' ms' : ''}</span>)}
      </div>
      <div className={styles.lanes}>
        {runModes.map(mode => <RunLane key={mode} mode={mode} active={runningMode === mode}
          measurement={measurements?.[mode]} scale={scale} text={text} number={number} />)}
      </div>
      <div className={styles.legend} aria-hidden="true">
        <span>{text.elapsed}</span><span>{text.compute}</span><span>{text.frameIntervals}</span>
      </div>
      <details className={styles.methods}>
        <summary>{text.notes}</summary>
        <p>{text.methods}</p>
        <p>{text.details}</p>
      </details>
    </section>
  )
}
