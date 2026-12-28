import { useEffect } from 'react'
import { AppState, View } from 'react-native'
import type { StatusApp } from '../../modules/grabmux-engine'
import { StatusFilters } from '../features/statuses/status-filters'
import { StatusTiles } from '../features/statuses/status-tiles'
import { statusPlace, useStatusStore } from '../features/statuses/status-store'
import { Button } from '../ui/button'
import { Notice, Stack } from '../ui/layout'
import { hasMotion } from '../ui/motion'
import { Waiting } from '../ui/progress/waiting'
import { Alert, Status, Text } from '../ui/text'
import { Connected } from '../ui/connected'
import { PartPage } from './part-page'
import { useScrollPlace } from './scroll-place'

const NAMES: Record<StatusApp, string> = {
  'com.whatsapp': 'WhatsApp',
  'com.whatsapp.w4b': 'WhatsApp Business',
}

/** The photos and videos that WhatsApp keeps of the statuses that the user has watched. */
export function StatusPage() {
  const scroll = useScrollPlace(statusPlace)
  const { apps, app, isWrongFolder, show, read } = useStatusStore()
  useEffect(() => {
    // The user may have watched more of them in the meantime. Beside WhatsApp on a split screen, only
    // the focus changes.
    const change = AppState.addEventListener('focus', () => void read())
    return () => change.remove()
  }, [read])
  return (
    <PartPage name="statuses" title="Statuses" scroll={scroll} place={statusPlace} gap={12}>
      {apps.length > 1 && (
        <View style={{ paddingHorizontal: 20 }}>
          <Connected
            label="App"
            choices={apps.map((value) => ({ value, label: NAMES[value] }))}
            chosen={app}
            onChange={(value) => void show(value)}
          />
        </View>
      )}
      <StatusFilters
        onChosen={() => scroll.ref.current?.scrollTo({ y: 0, animated: hasMotion() })}
      />
      <Stack style={{ width: '100%', maxWidth: 640, paddingHorizontal: 20 }}>
        {apps.length === 0 ? (
          <Text>WhatsApp is not on this phone. Without it there are no statuses to show.</Text>
        ) : (
          <Folder name={NAMES[app]} />
        )}
        {isWrongFolder && (
          <Alert>
            This was not the folder of {NAMES[app]}. Choose it again, and stay in the folder that
            opens.
          </Alert>
        )}
      </Stack>
      <StatusTiles />
      {apps.length > 0 && (
        <Text size="small" tone="muted" style={{ paddingHorizontal: 20, maxWidth: 640 }}>
          Photos and videos of statuses that you watched in {NAMES[app]} during the last 24 hours.{' '}
          {NAMES[app]} keeps none of those with only text or a voice message.
        </Text>
      )}
    </PartPage>
  )
}

/** Asks for the folder, or says why nothing is shown. */
function Folder({ name }: { name: string }) {
  const { found, chooseFolder, read } = useStatusStore()
  if (!found) {
    return (
      <Waiting>
        <Status tone="muted">Looking for statuses</Status>
      </Waiting>
    )
  }
  if (found.state === 'found') {
    if (found.items.length > 0) return null
    return (
      <Notice action={<Button onPress={() => void read()}>Look again</Button>}>
        <Text>There is nothing here yet. Watch a status in {name}, then come back.</Text>
      </Notice>
    )
  }
  if (found.state === 'missing' || found.state === 'failed') {
    const isMissing = found.state === 'missing'
    return (
      <Notice
        action={
          <>
            <Button onPress={() => void read()}>Look again</Button>
            <Button onPress={() => void chooseFolder()}>Choose the folder again</Button>
          </>
        }
      >
        <Text isBold>
          {isMissing
            ? 'No folder with statuses was found.'
            : `The folder of ${name} could not be read.`}
        </Text>
        <Text>
          {isMissing
            ? `${name} makes it when you watch your first status. If you have watched one, choose the folder again.`
            : 'Look again in a moment. If that does not help, choose the folder again.'}
        </Text>
      </Notice>
    )
  }
  return (
    <Notice
      action={
        <Button variant="default" onPress={() => void chooseFolder()}>
          Choose the folder
        </Button>
      }
    >
      <Text isBold>
        {found.state === 'taken-back'
          ? `Grabmux may no longer look into the folder of ${name}.`
          : `Grabmux needs your permission to look into the folder of ${name}.`}
      </Text>
      <Text>
        Android opens the right folder. Press “Use this folder” there, and then “Allow”. Grabmux
        looks only for statuses, changes nothing in the folder and sends nothing from it anywhere.
      </Text>
    </Notice>
  )
}
