import { describe, expect, it } from 'vitest'
import { createRepository, DATABASE_KEY, PREFERENCES_KEY } from './repository'
import { createSeedDatabase } from './seed'

function memoryStorage(initial: Record<string, string> = {}): Storage & { writes: string[] } {
  const values = new Map(Object.entries(initial))
  const writes: string[] = []
  return {
    writes,
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => {
      writes.push(key)
      values.set(key, value)
    },
  }
}

describe('repository', () => {
  it('seeds on first open and persists it', () => {
    const storage = memoryStorage()
    const result = createRepository(storage).load()
    expect(result.notice).toBe('first_open')
    expect(result.db).toEqual(createSeedDatabase())
    expect(createRepository(storage).load()).toEqual({ db: createSeedDatabase() })
  })

  it('round-trips every collection, including an intentionally empty one', () => {
    const storage = memoryStorage()
    const repository = createRepository(storage)
    const db = { ...createSeedDatabase(), customers: [] }
    repository.save(db)
    const reloaded = createRepository(storage).load()
    expect(reloaded.notice).toBeUndefined()
    expect(reloaded.db).toEqual(db)
    expect(reloaded.db.customers).toEqual([])
  })

  it.each([
    ['unreadable', 'not json {'],
    ['unreadable', JSON.stringify({ ...createSeedDatabase(), appointments: undefined })],
    ['unsupported_version', JSON.stringify({ ...createSeedDatabase(), schemaVersion: 99 })],
  ])('falls back to the seed with a %s notice', (notice, raw) => {
    const result = createRepository(memoryStorage({ [DATABASE_KEY]: raw })).load()
    expect(result.notice).toBe(notice)
    expect(result.db).toEqual(createSeedDatabase())
  })

  it('restores the seed without touching preferences', () => {
    const storage = memoryStorage()
    const repository = createRepository(storage)
    repository.savePreferences({ isAttentionRailOpen: false })
    repository.save({ ...createSeedDatabase(), employees: [] })
    expect(repository.restoreSeed()).toEqual(createSeedDatabase())
    expect(repository.load().db.employees).toHaveLength(10)
    expect(repository.loadPreferences()).toEqual({ isAttentionRailOpen: false })
    expect(storage.getItem(PREFERENCES_KEY)).toBe('{"isAttentionRailOpen":false}')
  })

  it('writes the database with a single storage call per save', () => {
    const storage = memoryStorage()
    createRepository(storage).save(createSeedDatabase())
    expect(storage.writes).toEqual([DATABASE_KEY])
  })
})
