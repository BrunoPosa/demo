import { SCHEMA_VERSION, type Database } from '@/domain/model'
import { createSeedDatabase } from './seed'

export const DATABASE_KEY = 'vuoro:database'
export const PREFERENCES_KEY = 'vuoro:preferences'

export type LoadNotice = 'first_open' | 'unreadable' | 'unsupported_version'

export type LoadResult = { db: Database; notice?: LoadNotice }

export type Preferences = { isAttentionRailOpen?: boolean; weekStart?: string }

const COLLECTION_KEYS = [
  'customers',
  'properties',
  'employees',
  'agreements',
  'appointments',
  'workTimeEntries',
  'absences',
  'recoveries',
  'scheduleChanges',
  'notifications',
] as const

/**
 * Shallow shape check at the storage boundary: the right version, a settings
 * object and ten arrays. Records inside are trusted because only this app writes them.
 */
function parseDatabase(raw: string): Database | 'unreadable' | 'unsupported_version' {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return 'unreadable'
  }
  if (typeof parsed !== 'object' || parsed === null) return 'unreadable'
  if (!('schemaVersion' in parsed) || parsed.schemaVersion !== SCHEMA_VERSION) return 'unsupported_version'
  const record: Record<string, unknown> = { ...parsed }
  if (typeof record.settings !== 'object' || record.settings === null) return 'unreadable'
  if (!COLLECTION_KEYS.every((key) => Array.isArray(record[key]))) return 'unreadable'
  return parsed as Database
}

/** The only module that touches browser storage. */
export function createRepository(storage: Storage) {
  function save(db: Database): void {
    storage.setItem(DATABASE_KEY, JSON.stringify(db))
  }

  function restoreSeed(): Database {
    const seed = createSeedDatabase()
    save(seed)
    return seed
  }

  function load(): LoadResult {
    const raw = storage.getItem(DATABASE_KEY)
    if (raw === null) return { db: restoreSeed(), notice: 'first_open' }
    const parsed = parseDatabase(raw)
    if (typeof parsed === 'string') return { db: restoreSeed(), notice: parsed }
    return { db: parsed }
  }

  function loadPreferences(): Preferences {
    try {
      const parsed: unknown = JSON.parse(storage.getItem(PREFERENCES_KEY) ?? '{}')
      return typeof parsed === 'object' && parsed !== null ? parsed : {}
    } catch {
      return {}
    }
  }

  function savePreferences(preferences: Preferences): void {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))
  }

  return { load, save, restoreSeed, loadPreferences, savePreferences }
}

export type Repository = ReturnType<typeof createRepository>
