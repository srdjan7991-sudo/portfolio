export const workloadSizes = [300_000, 4_500_000, 10_000_000] as const
export type WorkloadSize = (typeof workloadSizes)[number]

export type ReportSummary = Readonly<{
  accepted: number
  totals: readonly [number, number, number]
  checksum: string
}>

export type MeasuredReport = Readonly<{
  summary: ReportSummary
  computeMs: number
}>

export function isWorkloadSize(value: unknown): value is WorkloadSize {
  return workloadSizes.some(size => size === value)
}

export function summarizeReadings(rows: WorkloadSize, mayContinue: () => boolean = () => true): ReportSummary | null {
  const totals: [number, number, number] = [0, 0, 0]
  let accepted = 0

  // Generate the same input in both contexts, so transfers and allocation cannot change the dataset.
  for (let start = 0; start < rows; start += 1_024) {
    if (!mayContinue()) return null
    const end = Math.min(rows, start + 1_024)
    for (let index = start; index < end; index++) {
      const seed = Math.imul(index ^ 0x12d687, 0x5bd1e995)
      const record = Math.imul(seed ^ (seed >>> 13), 0x27d4eb2d) >>> 0
      if ((record & 7) === 0) continue
      const group = (record >>> 7) % totals.length
      const reading = (record >>> 16) % 1_000
      const weight = 1 + ((record >>> 4) & 7)
      totals[group] += reading * weight
      accepted++
    }
  }

  let digest = accepted
  for (const total of totals) digest = Math.imul(digest ^ total, 0x01000193)
  return { accepted, totals, checksum: (digest >>> 0).toString(16).padStart(8, '0') }
}

export function sameSummary(first: ReportSummary, second: ReportSummary): boolean {
  return first.accepted === second.accepted && first.checksum === second.checksum &&
    first.totals.every((total, index) => total === second.totals[index])
}
