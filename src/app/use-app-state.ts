import { createContext, useContext } from 'react'
import type { Preferences } from '@/data/repository'
import type { Database } from '@/domain/model'

export type AppState = {
  db: Database
  preferences: Preferences
  updatePreferences: (changes: Partial<Preferences>) => void
}

export const AppStateContext = createContext<AppState | null>(null)

export function useAppState(): AppState {
  const appState = useContext(AppStateContext)
  if (!appState) throw new Error('useAppState must be used inside AppStateProvider')
  return appState
}
