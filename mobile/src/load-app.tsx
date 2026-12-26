import { DatabaseProblem } from '@shared/backend/database/migrate'
import type { ComponentType } from 'react'
import { CrashGate } from './components/crash-page'
import { StartProblem } from './components/start-problem'
import { start } from './start'

/** The screens need the backend as soon as they are loaded, so it starts before them. */
export function loadApp(changes?: Parameters<typeof start>[0]): ComponentType {
  try {
    start(changes)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { App } = require('./app') as typeof import('./app')
    return () => (
      <CrashGate>
        <App />
      </CrashGate>
    )
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    const isExplained = error instanceof DatabaseProblem
    return () => <StartProblem reason={reason} isExplained={isExplained} />
  }
}
