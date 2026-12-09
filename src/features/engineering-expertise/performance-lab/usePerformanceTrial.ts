import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { summarizeReadings } from './workload'
import type { MeasuredReport, WorkloadSize } from './workload'

const preparationMs = 950
const mainThreadBudgetMs = 115
const timeoutMs = 6_000
const maxFrameSamples = 100

export const runModes = ['main', 'worker'] as const
export type RunMode = (typeof runModes)[number]

export type FrameInterval = Readonly<{ startMs: number; endMs: number }>

export type Measurement = MeasuredReport & Readonly<{
  elapsedMs: number
  observedMs: number
  longestGapMs: number | null
  intervals: readonly FrameInterval[]
}>

type Failure = 'budget' | 'timeout' | 'worker-error' | 'hidden'
type Status = { kind: 'ready' | 'cancelled' }
  | { kind: 'preparing' | 'running' | 'complete'; mode: RunMode }
  | { kind: 'failure'; reason: Failure }

type Results = Partial<Record<WorkloadSize, Partial<Record<RunMode, Measurement>>>>
type Trial = {
  readonly preparationStart: number
  readonly intervals: FrameInterval[]
  frame?: number
  task?: number
  deadline?: number
  worker?: Worker
  previousFrame?: number
  start?: number
  longestGapMs?: number
  complete?: MeasuredReport & { elapsedMs: number }
}

function disposeTrial(trial: Trial) {
  if (trial.frame !== undefined) window.cancelAnimationFrame(trial.frame)
  window.clearTimeout(trial.task)
  window.clearTimeout(trial.deadline)
  if (trial.worker) {
    trial.worker.onmessage = null
    trial.worker.onerror = null
    trial.worker.onmessageerror = null
    trial.worker.terminate()
  }
}

export function usePerformanceTrial(monitor: RefObject<HTMLSpanElement | null>) {
  const [status, setStatus] = useState<Status>({ kind: 'ready' })
  const [results, setResults] = useState<Results>({})
  const current = useRef<Trial>(null)

  useEffect(() => {
    function stopInBackground() {
      if (!document.hidden || !current.current) return
      disposeTrial(current.current)
      current.current = null
      setStatus({ kind: 'failure', reason: 'hidden' })
    }

    document.addEventListener('visibilitychange', stopInBackground)
    return () => {
      document.removeEventListener('visibilitychange', stopInBackground)
      if (current.current) disposeTrial(current.current)
      current.current = null
    }
  }, [])

  function cancel() {
    if (!current.current) return
    disposeTrial(current.current)
    current.current = null
    setStatus({ kind: 'cancelled' })
  }

  function run(mode: RunMode, size: WorkloadSize) {
    if (current.current) return
    const trial: Trial = { preparationStart: performance.now(), intervals: [] }
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    current.current = trial
    monitor.current?.style.setProperty('--sweep-position', '0%')
    setStatus({ kind: 'preparing', mode })

    function fail(reason: Failure) {
      if (current.current !== trial) return
      disposeTrial(trial)
      current.current = null
      setStatus({ kind: 'failure', reason })
    }

    function receive(result: MeasuredReport) {
      if (current.current !== trial || trial.start === undefined) return
      trial.complete = { ...result, elapsedMs: performance.now() - trial.start }
      window.clearTimeout(trial.deadline)
    }

    function start() {
      if (document.hidden) { fail('hidden'); return }
      const startedAt = performance.now()
      trial.start = startedAt
      trial.deadline = window.setTimeout(() => fail('timeout'), timeoutMs)
      if (mode === 'main') {
        const summary = summarizeReadings(size, () => performance.now() - startedAt < mainThreadBudgetMs)
        if (summary) receive({ summary, computeMs: performance.now() - startedAt })
        else fail('budget')
        return
      }
      try {
        const worker = new Worker(new URL('./report.worker.ts', import.meta.url), { type: 'module' })
        trial.worker = worker
        worker.onmessage = (event: MessageEvent<MeasuredReport>) => receive(event.data)
        worker.onerror = () => fail('worker-error')
        worker.onmessageerror = () => fail('worker-error')
        worker.postMessage(size)
      } catch {
        fail('worker-error')
      }
    }

    function tick() {
      if (current.current !== trial) return
      // Read the callback's execution time, which can differ from the frame timestamp supplied by rAF.
      const time = performance.now()
      const preparingFor = Math.max(0, time - trial.preparationStart)
      if (!motionPreference.matches) {
        const position = 50 - 50 * Math.cos(Math.PI * preparingFor / (1.5 * preparationMs))
        monitor.current?.style.setProperty('--sweep-position', `${position}%`)
      }
      const { start: started, previousFrame, complete } = trial

      if (started !== undefined && previousFrame !== undefined && time >= started) {
        const interval = { startMs: previousFrame - started, endMs: time - started }
        if (trial.intervals.length < maxFrameSamples) trial.intervals.push(interval)
        trial.longestGapMs = Math.max(trial.longestGapMs ?? 0, time - previousFrame)
      }
      if (complete && started !== undefined) {
        const measurement: Measurement = {
          ...complete,
          observedMs: time - started,
          longestGapMs: trial.longestGapMs ?? null,
          intervals: trial.intervals,
        }
        disposeTrial(trial)
        current.current = null
        setResults(previous => ({ ...previous, [size]: { ...previous[size], [mode]: measurement } }))
        setStatus({ kind: 'complete', mode })
        return
      }
      if (trial.task === undefined && preparingFor >= preparationMs) {
        setStatus({ kind: 'running', mode })
        // Allow the preceding frame to paint before dispatching the measured task.
        trial.task = window.setTimeout(start, 0)
      }
      trial.previousFrame = time
      trial.frame = window.requestAnimationFrame(tick)
    }

    trial.frame = window.requestAnimationFrame(tick)
  }

  function reset(size: WorkloadSize) {
    if (current.current) return
    setResults(previous => ({ ...previous, [size]: undefined }))
    setStatus({ kind: 'ready' })
  }

  return { status, results, run, cancel, reset, clearStatus: () => setStatus({ kind: 'ready' }) }
}
