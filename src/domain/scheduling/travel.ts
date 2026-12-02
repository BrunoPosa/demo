import type { Location } from '../model'

/** Simplified, symmetric planning estimates (brief §15.6, §15.19); not live routing. */
const TRAVEL_MIN: Record<string, number> = {
  'espoo-tapiola|helsinki-keskusta': 30,
  'helsinki-keskusta|vantaa-tikkurila': 35,
  'espoo-tapiola|vantaa-tikkurila': 45,
  'helsinki-keskusta|pitajanmaki-office': 20,
  'espoo-tapiola|pitajanmaki-office': 20,
  'pitajanmaki-office|vantaa-tikkurila': 30,
}

const SAME_AREA_MIN = 15

export function travelMinutes(from: Location, to: Location): number {
  if (from === to) return SAME_AREA_MIN
  const key = [from, to].sort().join('|')
  const minutes = TRAVEL_MIN[key]
  if (minutes === undefined) throw new Error(`No travel estimate for ${key}`)
  return minutes
}
