import { STATUS_NAME } from '@shared/status'
import { useEffect } from 'react'
import { AppState, ScrollView, View } from 'react-native'
import type { StatusApp } from '../../modules/grabmux-engine'
import { StatusTiles } from '../components/status-tiles'
import { TitleLine } from '../components/top-bar'
import { useStatusStore } from '../store/status-store'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { useColours } from '../ui/colours'
import { Notice, Stack } from '../ui/layout'
import { Alert, Status, Text } from '../ui/text'

const NAMES: Record<StatusApp, string> = {
  'com.whatsapp': 'WhatsApp',
  'com.whatsapp.w4b': 'WhatsApp Business',
}

/** The photos and videos that WhatsApp keeps of the statuses that the user has watched. */
export function StatusPage() {
  const { apps, app, isWrongFolder, close, show, read } = useStatusStore()
  useEffect(() => {
    // The user may have watched more of them in the meantime. Beside WhatsApp on a split screen, only
    // the focus changes.
    const change = AppState.addEventListener('focus', () => void read())
    return () => change.remove()
  }, [read])
  return (
    <>
      <TitleLine title={STATUS_NAME} back="Done" onBack={close} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 28, gap: 16 }}
      >
        <Stack style={{ width: '100%', maxWidth: 640 }}>
          {apps.length > 1 && (
            <RadioChoices
              label="App"
              choices={apps.map((value) => ({ value, label: NAMES[value] }))}
              chosen={app}
              onChange={(value) => void show(value)}
            />
          )}
          <Text tone="muted">
            Photos and videos of statuses that you watched in {NAMES[app]} during the last 24 hours.
            Statuses with only text or a voice message are not here, because {NAMES[app]} keeps no
            photo or video of them.
          </Text>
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
      </ScrollView>
      <SaveBar />
    </>
  )
}

/** Asks for the folder, or says why nothing is shown. */
function Folder({ name }: { name: string }) {
  const { found, chooseFolder, read } = useStatusStore()
  if (!found) return <Status tone="muted">Looking for statuses...</Status>
  if (found.state === 'found') {
    if (found.items.length > 0) return null
    return <Text>There is nothing here yet. Watch a status in {name}, then come back.</Text>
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

/** Below the list, so that it is in view for every tick. */
function SaveBar() {
  const colours = useColours()
  const { found, ticked, isSaving, note, problem, saveTicked } = useStatusStore()
  if (found?.state !== 'found' || found.items.length === 0) return null
  const count = ticked.length
  return (
    <View
      style={{
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: colours.border,
        backgroundColor: colours.card,
      }}
    >
      {problem && <Alert>{problem}</Alert>}
      {note && <Status>{note}</Status>}
      <Text size="small" tone="muted">
        Ask the person who posted it before you share it with others.
      </Text>
      <Button
        variant="default"
        disabled={count === 0 || isSaving}
        onPress={() => void saveTicked()}
      >
        {isSaving ? 'Saving...' : count === 0 ? 'Tick what you want to save' : `Save ${count}`}
      </Button>
    </View>
  )
}
