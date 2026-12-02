import { useState, type ReactNode } from 'react'
import { createRepository, type Preferences } from '@/data/repository'
import { DEMO_NOW, SUPERVISOR_NAME } from '@/data/seed'
import type { CommandContext } from '@/domain/model'
import { AppStateContext, type Command } from './use-app-state'

const COMMAND_CONTEXT: CommandContext = { now: DEMO_NOW, user: { name: SUPERVISOR_NAME } }

/** Loads the database and preferences once; storage is injectable so tests stay in memory. */
export function AppStateProvider({ storage = window.localStorage, children }: { storage?: Storage; children: ReactNode }) {
  const [repository] = useState(() => createRepository(storage))
  const [db, setDb] = useState(() => repository.load().db)
  const [preferences, setPreferences] = useState(() => repository.loadPreferences())

  function updatePreferences(changes: Partial<Preferences>) {
    const next = { ...preferences, ...changes }
    setPreferences(next)
    repository.savePreferences(next)
  }

  function runCommand(command: Command) {
    const result = command(db, COMMAND_CONTEXT)
    if (result.ok) {
      setDb(result.db)
      repository.save(result.db)
    }
    return result
  }

  return <AppStateContext value={{ db, preferences, updatePreferences, runCommand }}>{children}</AppStateContext>
}
