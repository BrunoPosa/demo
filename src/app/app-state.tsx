import { useState, type ReactNode } from 'react'
import { createRepository, type Preferences } from '@/data/repository'
import { AppStateContext } from './use-app-state'

/** Loads the database and preferences once; storage is injectable so tests stay in memory. */
export function AppStateProvider({ storage = window.localStorage, children }: { storage?: Storage; children: ReactNode }) {
  const [repository] = useState(() => createRepository(storage))
  const [db] = useState(() => repository.load().db)
  const [preferences, setPreferences] = useState(() => repository.loadPreferences())

  function updatePreferences(changes: Partial<Preferences>) {
    const next = { ...preferences, ...changes }
    setPreferences(next)
    repository.savePreferences(next)
  }

  return <AppStateContext value={{ db, preferences, updatePreferences }}>{children}</AppStateContext>
}
