import { useEffect } from 'react'
import type { CopiedLinks } from '@shared/api'
import { qualityName, type QualityChoice } from '@shared/quality'
import { Row, Rows } from '@/components/rows'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { Switch } from '@/components/ui/switch'
import { useAppStore } from '@shared/ui/app-store'
import { useMemory } from '@shared/ui/saved-before'
import {
  AUDIO_CHOICES,
  CONTAINER_CHOICES,
  qualityValue,
  RESOLUTION_CHOICES,
} from '@shared/ui/settings-choices'
import { PickOne } from './pick-one'

const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'best' },
  ...RESOLUTION_CHOICES,
  { kind: 'compatible' },
  ...AUDIO_CHOICES,
]

const COPIED_LINKS: { value: CopiedLinks; label: string }[] = [
  { value: 'fill', label: 'Fill in when I open Grabmux' },
  { value: 'notify', label: 'Also tell me at once' },
  { value: 'off', label: 'Off' },
]

function MemoryRow() {
  const { note, isEmpty, forget, load, problem } = useMemory()
  useEffect(() => void load(), [load])
  return (
    <Row
      name="Videos you saved before"
      note={note}
      control={
        <Button disabled={isEmpty} onClick={() => void forget()}>
          Forget these videos
        </Button>
      }
    >
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </Row>
  )
}

export function SavingSettings() {
  const store = useAppStore()
  const { settings, setDefaultQuality, setDefaultContainer, setNotifications } = store
  if (!settings) return null
  return (
    <Rows>
      <Row name="Save folder" control={<ChangeFolderButton />}>
        <SaveFolderPath />
      </Row>
      <Row
        name="Default quality"
        note="If a video does not have the chosen resolution, Grabmux uses the next lower one and tells you before the download starts. If it has no M4A sound, the original format is used."
        control={
          <NativeSelect
            aria-label="Default quality"
            value={qualityValue(settings.defaultQuality)}
            onChange={({ target }) => {
              const picked = DEFAULT_QUALITIES.find(
                (choice) => qualityValue(choice) === target.value,
              )
              if (picked) void setDefaultQuality(picked)
            }}
          >
            {DEFAULT_QUALITIES.map((choice) => (
              <option key={qualityValue(choice)} value={qualityValue(choice)}>
                {qualityName(choice)}
              </option>
            ))}
          </NativeSelect>
        }
      />
      <Row
        name="Default format"
        note="Used for Best quality and for a chosen resolution."
        control={
          <RadioChoices
            label="Default format"
            choices={CONTAINER_CHOICES}
            chosen={settings.defaultContainer}
            onChange={(container) => void setDefaultContainer(container)}
          />
        }
      />
      <Row
        name="Copied links"
        note="When you go to Grabmux after copying a video link, the link is already filled in. Windows can also show a notification as soon as you copy one, while Grabmux is open. Anything else that you copied is ignored and never kept."
        control={
          <PickOne
            label="Copied links"
            choices={COPIED_LINKS}
            chosen={settings.copiedLinks}
            onChange={(copiedLinks) => void store.setCopiedLinks(copiedLinks)}
          />
        }
      />
      <Row
        name="Notifications"
        note="Windows tells you when a download or the queue ends while another window is in front."
        control={
          <Switch
            label="Notifications"
            isOn={settings.notifications}
            onChange={(notifications) => void setNotifications(notifications)}
          />
        }
      />
      <MemoryRow />
    </Rows>
  )
}
