import { createContext, useContext } from 'react'
import type { LoadNotice, Preferences } from '@/data/repository'
import type { CommandResult } from '@/domain/commands/recovery'
import type { CommandContext, Database } from '@/domain/model'

export type Command = (db: Database, ctx: CommandContext) => CommandResult

export type AppState = {
  db: Database
  preferences: Preferences
  /** Why the seed was loaded instead of saved data, if it was. */
  loadNotice?: LoadNotice
  updatePreferences: (changes: Partial<Preferences>) => void
  /** Runs a domain command; on success the new database is shown and saved once. */
  runCommand: (command: Command) => CommandResult
  /** Replaces all saved data with the seed; preferences are kept. */
  restoreDemoData: () => void
}

export const AppStateContext = createContext<AppState | null>(null)

export function useAppState(): AppState {
  const appState = useContext(AppStateContext)
  if (!appState) throw new Error('useAppState must be used inside AppStateProvider')
  return appState
}
