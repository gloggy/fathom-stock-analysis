import type { Freq } from './types'

export type View = 'absolute' | 'yoy'

export interface BarDatum {
  label: string
  value: number | null
}

// Calendar quarter-ends: [monthIndex, day] for Mar, Jun, Sep, Dec.
const Q_ENDS: [number, number][] = [
  [2, 31],
  [5, 30],
  [8, 30],
  [11, 31],
]

export function periodLabel(p: string, freq: Freq): string {
  const d = new Date(p)
  if (freq === 'annual') return String(d.getUTCFullYear())
  // Snap to the nearest calendar quarter-end. Fiscal period-ends are often a
  // few days off (e.g. 2023-07-01 for a Q2), which a naive month/3 would
  // mislabel and produce duplicate/missing quarters.
  const y = d.getUTCFullYear()
  let best = { year: y, q: 1 }
  let bestDiff = Infinity
  for (const yy of [y - 1, y, y + 1]) {
    for (let qi = 0; qi < 4; qi++) {
      const [m, day] = Q_ENDS[qi]
      const diff = Math.abs(Date.UTC(yy, m, day) - d.getTime())
      if (diff < bestDiff) {
        bestDiff = diff
        best = { year: yy, q: qi + 1 }
      }
    }
  }
  return `${best.year} Q${best.q}`
}

// Year-over-year % change. Annual compares to the prior period (lag 1);
// quarterly compares to the same quarter a year ago (lag 4).
function yoy(values: (number | null)[], freq: Freq): (number | null)[] {
  const lag = freq === 'quarterly' ? 4 : 1
  return values.map((v, i) => {
    const prev = values[i - lag]
    if (v == null || prev == null || prev === 0) return null
    return ((v - prev) / Math.abs(prev)) * 100
  })
}

/**
 * Build chart data from a financial series, applying the view transform and
 * trimming to the selected range.
 * @param years range in years; quarterly keeps years*4 periods.
 */
export function buildBars(
  periods: string[],
  values: (number | null)[],
  freq: Freq,
  view: View,
  years: number,
): BarDatum[] {
  const display = view === 'yoy' ? yoy(values, freq) : values
  let all: BarDatum[] = periods.map((p, i) => ({
    label: periodLabel(p, freq),
    value: display[i] ?? null,
  }))
  // YOY has structural leading nulls (the earliest periods have no prior-year
  // value to compare against). Drop them so the chart fills from the left
  // instead of showing an empty gap.
  if (view === 'yoy') {
    let start = 0
    while (start < all.length && all[start].value == null) start++
    all = all.slice(start)
  }
  const keep = freq === 'quarterly' ? years * 4 : years
  return all.slice(-keep)
}
