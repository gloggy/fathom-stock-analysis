/** Centered spinner + label, used for full-section loading states. */
export default function Loading({ label = 'Loading…', height }: { label?: string; height?: number }) {
  return (
    <div className="center-state" style={height ? { minHeight: height, padding: 0 } : undefined}>
      <div className="spinner" />
      <div>{label}</div>
    </div>
  )
}
