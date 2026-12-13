// Semicircular "speedometer" dial for the CNN Fear & Greed Index (0-100),
// red (extreme fear) on the left through green (extreme greed) on the right,
// with a needle pointing at the current score.

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180
  return [cx + r * Math.cos(a), cy - r * Math.sin(a)]
}

function arc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const [x1, y1] = polar(cx, cy, r, startDeg)
  const [x2, y2] = polar(cx, cy, r, endDeg)
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0
  // angle decreases left(180)->right(0); sweep=1 draws the arc over the top.
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`
}

const SEGMENTS: [number, number, string][] = [
  [180, 144, '#ef4444'],
  [144, 108, '#f59e0b'],
  [108, 72, '#eab308'],
  [72, 36, '#84cc16'],
  [36, 0, '#22c55e'],
]

export default function FearGreedGauge({ score }: { score: number }) {
  const cx = 110
  const cy = 108
  const r = 86
  const s = Math.max(0, Math.min(100, score))
  const needleAng = 180 - 1.8 * s
  const [nx, ny] = polar(cx, cy, r - 20, needleAng)

  return (
    <svg viewBox="0 0 220 124" className="fg-dial" role="img" aria-label={`Fear and Greed score ${Math.round(s)}`}>
      {SEGMENTS.map(([a, b, c], i) => (
        <path key={i} d={arc(cx, cy, r, a, b)} stroke={c} strokeWidth={18} fill="none" />
      ))}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="var(--text)" strokeWidth={3.5} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={7} fill="var(--text)" />
      <circle cx={cx} cy={cy} r={3} fill="var(--bg-card)" />
    </svg>
  )
}
