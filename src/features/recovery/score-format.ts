export function formatPoints(points: number): string {
  return String(Math.round(points * 10) / 10)
}
