import { useEffect, useState, type ReactNode } from 'react'
import { DOWNLOAD_PAGE } from '@shared/app-info'
import { APPS_WORDS, BOTH_APPS } from '@shared/facts/app/both-apps'
import type { AppName } from '@shared/facts/app/function-parts'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { createAbout } from '@shared/ui/app/about'
import { useAppStore } from '@shared/ui/app/app-store'
import { Logo } from '@/features/app/logo'
import { QrCode } from '@/features/send/qr-code'
import { Button } from '@/ui/button'
import { Arrow, PRESSED_LINE } from '@/ui/line-button'
import { BLOCK, RowBox } from '@/ui/rows/block'
import { Buttons, Note } from '@/ui/rows/line'
import { TextPage } from './text-page'

/** Everything that can be installed, and how the other app gets onto the phone. */
export function AppsPage() {
  const [useAbout] = useState(createAbout)
  const { about, load } = useAbout()
  useEffect(() => void load(), [load])
  return (
    <TextPage title={FUNCTIONS.appsPage.name}>
      <App app="phone">
        <ForThePhone />
      </App>
      <App app="windows" version={about?.version ?? ''}>
        <PartOfWindows part="terminal" />
        <PartOfWindows part="aiApps" />
        <RowBox>
          <Note>{APPS_WORDS.parts}</Note>
        </RowBox>
      </App>
    </TextPage>
  )
}

interface AppProps {
  app: AppName
  /** Only of the one that is open now. */
  version?: string
  children: ReactNode
}

function App({ app, version, children }: AppProps) {
  const { name, text, needs } = BOTH_APPS[app]
  return (
    <section aria-label={name} className={BLOCK}>
      <RowBox className="flex items-start gap-4 wrap-anywhere">
        <Logo className="size-11 shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-semibold">{name}</h2>
          <p>{text}</p>
          <p className="text-muted-foreground">{needs}</p>
          {version !== undefined && (
            <p className="font-semibold">
              {APPS_WORDS.isThis}
              {version && `, version ${version}`}
            </p>
          )}
        </div>
      </RowBox>
      {children}
    </section>
  )
}

/** The camera of the phone reads the address. The code is drawn here, and nobody is asked for it. */
function ForThePhone() {
  const [isCopied, setIsCopied] = useState(false)
  return (
    <RowBox className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <QrCode text={DOWNLOAD_PAGE} className="max-w-40" />
      <div className="min-w-56 flex-1 space-y-3">
        <p>Read this code with the camera of your phone, or open the address there.</p>
        <p className="font-semibold wrap-anywhere select-text">{DOWNLOAD_PAGE}</p>
        <Buttons>
          <Button
            aria-label={APPS_WORDS.copyLabel}
            onClick={() => void grabmux.copyAppsAddress().then(() => setIsCopied(true))}
          >
            {APPS_WORDS.copy}
          </Button>
          <span role="status" className="self-center text-sm text-muted-foreground">
            {isCopied && APPS_WORDS.copied}
          </span>
        </Buttons>
      </div>
    </RowBox>
  )
}

/** Leads to its line in Settings, where it is switched on. */
function PartOfWindows({ part }: { part: 'terminal' | 'aiApps' }) {
  const openSetting = useAppStore((state) => state.openSetting)
  const { name, text } = FUNCTIONS[part]
  return (
    <button type="button" className={PRESSED_LINE} onClick={() => openSetting('App', name)}>
      <span className="min-w-0 flex-1 py-2">
        <span className="block font-semibold">{name}</span>{' '}
        <span className="block text-muted-foreground">{text}</span>
      </span>
      <Arrow to="next" />
    </button>
  )
}
