import type { GoodCopy } from '@shared/backend/database/good-copies'
import { DatabaseProblem } from '@shared/backend/database/migrate'
import { DamagedDatabase, replaceDamaged } from '@shared/backend/database/open-safely'
import { useEffect, type ComponentType } from 'react'
import engine from '../modules/grabmux-engine'
import { DATABASE_NAME } from './backend/start-backend'
import { CrashGate } from './features/problems/crash-page'
import { StartProblem } from './features/app/start-problem'
import { DamagedStart } from './features/problems/damaged-start'
import { databaseFiles } from './backend/open-database'
import { start } from './start'

type SharePage = typeof import('./pages/share/share-app')

/** Not there when the app can only show a problem. */
let takeOpened: (() => void) | undefined

/** The screens need the backend as soon as they are loaded, so it starts before them. */
export function loadApp(changes?: Parameters<typeof start>[0]): ComponentType {
  try {
    takeOpened = start(changes)
    return () => (
      <CrashGate>
        <WholeApp />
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

/** Loaded when it is shown, because a shared link needs only its panel, and soon. */
function WholeApp() {
  // The panel for a shared link may have started everything before, and then nobody has read what opened this screen.
  useEffect(() => takeOpened?.(), [])
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { App } = require('./app') as typeof import('./app')
  return <App />
}

/** The panel above an app that shares a link. Call it after loadApp. */
export function loadShare(): ComponentType<{ text: string; order: number }> {
  if (!takeOpened) return OnlyWholeApp
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ShareApp } = require('./pages/share/share-app') as SharePage
  return (props) => (
    <CrashGate>
      <ShareApp {...props} />
    </CrashGate>
  )
}

/** Only there is room for what is wrong. */
function OnlyWholeApp() {
  useEffect(() => void engine.openFromShare(null), [])
  return null
}
