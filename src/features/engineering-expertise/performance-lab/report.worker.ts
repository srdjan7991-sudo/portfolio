import { isWorkloadSize, summarizeReadings } from './workload'
import type { MeasuredReport } from './workload'

// The project compiles with the DOM library. This script is loaded exclusively as a dedicated worker.
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null
  postMessage: (result: MeasuredReport) => void
}

scope.onmessage = ({ data }) => {
  if (!isWorkloadSize(data)) return
  const start = performance.now()
  const summary = summarizeReadings(data)
  if (summary) scope.postMessage({ summary, computeMs: performance.now() - start })
}
