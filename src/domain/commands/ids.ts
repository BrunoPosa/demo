/** Next readable ID such as `R-003`, derived from the IDs already in the data. */
export function nextId(prefix: string, existing: readonly { id: string }[]): string {
  const highest = existing.reduce((max, record) => {
    if (!record.id.startsWith(`${prefix}-`)) return max
    const number = Number(record.id.slice(prefix.length + 1))
    return Number.isInteger(number) ? Math.max(max, number) : max
  }, 0)
  return `${prefix}-${String(highest + 1).padStart(3, '0')}`
}

export function nextIds(prefix: string, existing: readonly { id: string }[], count: number): string[] {
  const first = Number(nextId(prefix, existing).slice(prefix.length + 1))
  return Array.from({ length: count }, (_, index) => `${prefix}-${String(first + index).padStart(3, '0')}`)
}
