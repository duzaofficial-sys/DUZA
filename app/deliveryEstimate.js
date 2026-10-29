export function estimateRange(minDays, maxDays, from = new Date()) {
  if (minDays === null || minDays === undefined || minDays === '') return null
  const a = Number(minDays)
  const b = maxDays === null || maxDays === undefined || maxDays === '' ? a : Number(maxDays)
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  const format = (days) => {
    const d = new Date(from)
    d.setDate(d.getDate() + days)
    return d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })
  }
  return lo === hi ? format(lo) : format(lo) + ' – ' + format(hi)
}