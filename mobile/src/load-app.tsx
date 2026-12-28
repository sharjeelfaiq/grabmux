import type { GoodCopy } from '@shared/backend/database/good-copies'
import { DatabaseProblem } from '@shared/backend/database/migrate'
import { DamagedDatabase, replaceDamaged } from '@shared/backend/database/open-safely'
import type { ComponentType } from 'react'
import engine from '../modules/grabmux-engine'
import { DATABASE_NAME } from './backend/start-backend'
import { CrashGate } from './features/problems/crash-page'
import { StartProblem } from './features/app/start-problem'
import { DamagedStart } from './features/problems/damaged-start'
import { databaseFiles } from './backend/open-database'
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
    if (error instanceof DamagedDatabase) {
      const begin = (copy: GoodCopy | undefined) => {
        const name = changes?.databaseName ?? DATABASE_NAME
        replaceDamaged(databaseFiles, `${engine.folders().files}/${name}`, copy)
        return loadApp(changes)
      }
      return () => <DamagedStart copy={error.copy} begin={begin} />
    }
    const reason = error instanceof Error ? error.message : String(error)
    const isExplained = error instanceof DatabaseProblem
    return () => <StartProblem reason={reason} isExplained={isExplained} />
  }
}
