import { describe, expect, it } from 'vitest'
import { sameSummary, summarizeReadings } from './workload'

describe('synthetic report workload', () => {
  it('produces the defined aggregate and checksum for the same input', () => {
    const summary = summarizeReadings(300_000)
    const secondResult = summarizeReadings(300_000)

    expect(summary).toEqual({
      accepted: 262_503,
      totals: [195_669_823, 196_502_923, 196_130_851],
      checksum: '927ddf6e',
    })
    expect(secondResult).toEqual(summary)
    if (!summary || !secondResult) throw new Error('Expected completed workload')
    expect(sameSummary(summary, secondResult)).toBe(true)
    expect(sameSummary(summary, { ...secondResult, totals: [0, 0, 0] })).toBe(false)
  })

  it('discards partial aggregates when a time-budget guard stops the workload', () => {
    let checks = 0
    const result = summarizeReadings(300_000, () => ++checks < 3)

    expect(result).toBeNull()
    expect(checks).toBe(3)
  })
})
