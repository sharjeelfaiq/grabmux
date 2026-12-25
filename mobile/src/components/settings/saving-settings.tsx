import { qualityName, type QualityChoice } from '@shared/quality'
import { useAppStore } from '@shared/ui/app-store'
import { useMemory } from '@shared/ui/saved-before'
import {
  AUDIO_CHOICES,
  CONTAINER_CHOICES,
  qualityValue,
  RESOLUTION_CHOICES,
} from '@shared/ui/settings-choices'
import { useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'
import { askForNotifications, canNotify } from '../../store/notification-permission'
import { Button } from '../../ui/button'
import { RadioChoices } from '../../ui/choice'
import { Lines, Wrap } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Switch } from '../../ui/switch'
import { Alert, Text } from '../../ui/text'
import { Row } from '../rows'
import { ChangeFolderButton, SaveFolderPath } from '../save-folder'

const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'best' },
  ...RESOLUTION_CHOICES,
  { kind: 'compatible' },
  ...AUDIO_CHOICES,
]

export function SavingSettings() {
  const { settings, setDefaultQuality, setDefaultContainer, setCopiedLinks } = useAppStore()
  if (!settings) return null
  return (
    <Lines>
      {[
        <Row key="folder" name="Save folder">
          <SaveFolderPath />
          <Wrap>
            <ChangeFolderButton />
          </Wrap>
        </Row>,
        <Row
          key="quality"
          name="Default quality"
          note="If a video does not have the chosen resolution, Grabmux uses the next lower one and tells you before the download starts. If it has no M4A sound, the original format is used."
        >
          <Select
            label="Default quality"
            value={qualityValue(settings.defaultQuality)}
            options={DEFAULT_QUALITIES.map((choice) => ({
              value: qualityValue(choice),
              label: qualityName(choice),
            }))}
            onChange={(value) => {
              const picked = DEFAULT_QUALITIES.find((choice) => qualityValue(choice) === value)
              if (picked) void setDefaultQuality(picked)
            }}
          />
        </Row>,
        <Row
          key="format"
          name="Default format"
          note="Used for Best quality and for a chosen resolution."
        >
          <RadioChoices
            label="Default format"
            choices={CONTAINER_CHOICES}
            chosen={settings.defaultContainer}
            onChange={(container) => void setDefaultContainer(container)}
          />
        </Row>,
        <Row
          key="copied"
          name="Copied links"
          note="When you open Grabmux after copying a video link, the link is already filled in. Android may tell you that Grabmux read what you copied. Anything else that you copied is ignored and never kept."
          control={
            <Switch
              label="Copied links"
              isOn={settings.copiedLinks !== 'off'}
              onChange={(isOn) => void setCopiedLinks(isOn ? 'fill' : 'off')}
            />
          }
        />,
        <NotificationsRow key="notifications" isOn={settings.notifications} />,
        <MemoryRow key="memory" />,
      ]}
    </Lines>
  )
}

function MemoryRow() {
  const { note, isEmpty, forget, load, problem } = useMemory()
  useEffect(() => void load(), [load])
  return (
    <Row name="Videos you saved before" note={note}>
      {problem && <Alert>{problem}</Alert>}
      <Button disabled={isEmpty} onPress={() => void forget()}>
        Forget these videos
      </Button>
    </Row>
  )
}

function NotificationsRow({ isOn }: { isOn: boolean }) {
  const setNotifications = useAppStore((state) => state.setNotifications)
  const [isAllowed, setIsAllowed] = useState(true)
  useEffect(() => {
    const look = () => void canNotify().then(setIsAllowed)
    look()
    // The user may have changed it in Android's own settings.
    const change = AppState.addEventListener('change', look)
    return () => change.remove()
  }, [])
  const change = async (notifications: boolean) => {
    await setNotifications(notifications)
    if (notifications) await askForNotifications()
    setIsAllowed(await canNotify())
  }
  return (
    <Row
      name="Notifications"
      note="Grabmux tells you when a download or the queue ends while another app is in front."
      control={<Switch label="Notifications" isOn={isOn} onChange={(isOn) => void change(isOn)} />}
    >
      {isOn && !isAllowed && (
        <>
          <Text>Android does not allow Grabmux to show notifications.</Text>
          <Button onPress={() => void Linking.openSettings()}>Open Android's settings</Button>
        </>
      )}
    </Row>
  )
}
