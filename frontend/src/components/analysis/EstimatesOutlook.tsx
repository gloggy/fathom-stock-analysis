// Quarterly outlook: the last several REPORTED quarters (actual) plus the
// forward analyst estimates we have (current + next quarter), in one chart so
// you can see the trend heading into the estimates. Actual vs Estimate bars are
// coloured differently. (Free data only provides ~2 forward quarters of
// quarterly consensus; fiscal-year estimates live in the tables below.)
import { useEffect, useState } from 'react'
import { Bar, BarChart, Cell, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../../api/client'
import type { Estimates } from '../../types'
import { axisMoney, money, price } from '../../format'
import { periodLabel } from '../../chartUtils'

interface Bar0 {
  label: string
  value: number | null
  est: boolean
}

const ACTUAL = 'var(--blue)'
const EST = 'var(--green)'

function OutlookChart({
  title,
  bars,
  fmtAxis,
  fmtTip,
}: {
  title: string
  bars: Bar0[]
  fmtAxis: (v: number) => string
  fmtTip: (v: number) => string
}) {
  if (!bars.some((b) => b.value != null)) return null
  return (
    <div className="card">
      <div className="chart-card-title" style={{ marginBottom: 4 }}>{title}</div>
      <div className="est-legend">
        <span><i style={{ background: ACTUAL }} /> Actual</span>
        <span><i style={{ background: EST }} /> Estimate</span>
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={bars} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
          <YAxis width={56} tickFormatter={fmtAxis} tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' }}
            formatter={(v, _n, p) => [fmtTip(Number(v)), (p?.payload as Bar0)?.est ? 'Estimate' : 'Actual']}
          />
          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
            {bars.map((b, i) => (
              <Cell key={i} fill={b.est ? EST : ACTUAL} fillOpacity={b.est ? 0.85 : 1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function EstimatesOutlook({ symbol, estimates }: { symbol: string; estimates: Estimates }) {
  const [revBars, setRevBars] = useState<Bar0[]>([])
  const [epsBars, setEpsBars] = useState<Bar0[]>([])

  useEffect(() => {
    let active = true
    api
      .financials(symbol, 'income', 'quarterly')
      .then((inc) => {
        if (!active) return
        const n = inc.periods.length
        const start = Math.max(0, n - 6)
        const actualRev: Bar0[] = []
        const actualEps: Bar0[] = []
        for (let i = start; i < n; i++) {
          const label = periodLabel(inc.periods[i], 'quarterly')
          actualRev.push({ label, value: inc.series.revenue?.[i] ?? null, est: false })
          actualEps.push({ label, value: inc.series.eps_diluted?.[i] ?? null, est: false })
        }
        const findEst = (rows: Estimates['revenue'], period: string) =>
          rows.find((r) => r.period === period)?.estimate ?? null
        const estRev = ['0q', '+1q']
          .map((p, i) => ({ label: i === 0 ? 'Cur Q (E)' : 'Next Q (E)', value: findEst(estimates.revenue, p), est: true }))
          .filter((b) => b.value != null)
        const estEps = ['0q', '+1q']
          .map((p, i) => ({ label: i === 0 ? 'Cur Q (E)' : 'Next Q (E)', value: findEst(estimates.eps, p), est: true }))
          .filter((b) => b.value != null)
        setRevBars([...actualRev, ...estRev])
        setEpsBars([...actualEps, ...estEps])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [symbol, estimates])

  if (revBars.length === 0 && epsBars.length === 0) return null

  return (
    <div className="est-outlook">
      <OutlookChart title="Revenue — recent quarters & estimate" bars={revBars} fmtAxis={(v) => axisMoney(v)} fmtTip={(v) => money(v)} />
      <OutlookChart title="EPS — recent quarters & estimate" bars={epsBars} fmtAxis={(v) => price(v)} fmtTip={(v) => price(v)} />
    </div>
  )
}
