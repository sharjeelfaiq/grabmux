import { DOWNLOAD_PAGE } from '@shared/app-info'
import { APPS_WORDS, BOTH_APPS } from '@shared/facts/app/both-apps'
import type { AppName } from '@shared/facts/app/function-parts'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { createAbout } from '@shared/ui/app/about'
import { useEffect, useState, type ReactNode } from 'react'
import { Share, View } from 'react-native'
import { Logo } from '../features/app/logo'
import { PageLayout } from '../features/app/page-layout'
import { Button } from '../ui/button'
import { Icon } from '../ui/icon'
import { Wrap } from '../ui/layout'
import { RowBox, RowButton, Rows, RowWords } from '../ui/rows/group'
import { Alert, Status, Text } from '../ui/text'

/** Everything that can be installed, and how the other app gets onto the PC. */
export function AppsPage() {
  const [useAbout] = useState(createAbout)
  const { about, problem, load, openWebsite } = useAbout()
  useEffect(() => void load(), [load])
  return (
    <PageLayout title={FUNCTIONS.appsPage.name}>
      <App app="phone" version={about?.version ?? ''} />
      <App app="windows">
        <ForThePc />
        <PartOfWindows part="terminal" onPress={() => void openWebsite('terminal')} />
        <PartOfWindows part="aiApps" onPress={() => void openWebsite('aiApps')} />
        <RowBox>
          {problem && <Alert>{problem}</Alert>}
          <Text size="small" tone="muted">
            {APPS_WORDS.parts}
          </Text>
        </RowBox>
      </App>
    </PageLayout>
  )
}

interface AppProps {
  app: AppName
  /** Only of the one that is open now. */
  version?: string
  children?: ReactNode
}

function App({ app, version, children }: AppProps) {
  const { name, text, needs } = BOTH_APPS[app]
  return (
    <Rows accessibilityLabel={name}>
      <RowBox>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Logo size={44} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text isBold accessibilityRole="header">
              {name}
            </Text>
            <Text>{text}</Text>
            <Text tone="muted">{needs}</Text>
            {version !== undefined && (
              <Text isBold>
                {APPS_WORDS.isThis}
                {version && `, version ${version}`}
              </Text>
            )}
          </View>
        </View>
      </RowBox>
      {children}
    </Rows>
  )
}

/** A phone cannot install it, so the address goes to the PC in a mail or a chat. Grabmux sends nothing itself. */
function ForThePc() {
  const [note, setNote] = useState<{ copied: boolean } | null>(null)
  const share = () =>
    Share.share({ message: DOWNLOAD_PAGE }).then(
      () => setNote(null),
      () => setNote({ copied: false }),
    )
  const copy = () => grabmux.copyAppsAddress().then(() => setNote({ copied: true }))
  return (
    <RowBox>
      <Text>Open this address on your PC:</Text>
      <Text isBold selectable>
        {DOWNLOAD_PAGE}
      </Text>
      <Wrap>
        <Button onPress={() => void share()}>Send link to my PC</Button>
        <Button
          variant="plain"
          accessibilityLabel={APPS_WORDS.copyLabel}
          onPress={() => void copy()}
        >
          {APPS_WORDS.copy}
        </Button>
      </Wrap>
      {note?.copied && <Status>{APPS_WORDS.copied}</Status>}
      {note?.copied === false && <Alert>Android could not open its Share menu.</Alert>}
    </RowBox>
  )
}

/** The phone has neither of them, so this opens the guide. */
function PartOfWindows({ part, onPress }: { part: 'terminal' | 'aiApps'; onPress: () => void }) {
  const { name, text } = FUNCTIONS[part]
  return (
    <RowButton
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${text} Opens in your browser`}
      onPress={onPress}
    >
      <RowWords name={name} note={text} />
      <Icon name="next" size={18} colour="muted-foreground" />
    </RowButton>
  )
}
