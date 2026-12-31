import { BACKUP_NOTE, backupTexts, useBackupStore } from '@shared/ui/settings/backup-store'
import { useTextsForCopy, watchKeptTexts } from '@shared/ui/text/kept-texts'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Dialog } from '../../ui/above/dialog'
import { Wrap } from '../../ui/layout'
import { Alert, Status, Text } from '../../ui/text'
import { SettingLine } from '../../ui/rows/line'

/** One file with the history and the settings, for another phone or PC. */
export function BackupLine() {
  const { isBusy, message, problem, withTexts, choose, save, open } = useBackupStore()
  const texts = useTextsForCopy()
  useEffect(watchKeptTexts, [])
  return (
    <SettingLine name="Move to another device">
      <Text>{BACKUP_NOTE}</Text>
      {texts && (
        <TickLine
          name={texts}
          isChosen={withTexts}
          onChange={(withTexts) => choose({ withTexts })}
        />
      )}
      <Wrap>
        <Button disabled={isBusy} onPress={() => void save()}>
          Save a copy
        </Button>
        <Button disabled={isBusy} onPress={() => void open()}>
          Open a copy
        </Button>
      </Wrap>
      {message && <Status>{message}</Status>}
      {problem && <Alert>{problem}</Alert>}
    </SettingLine>
  )
}

interface TickLineProps {
  name: string
  note?: string
  isChosen: boolean
  onChange: (isChosen: boolean) => void
}

export const TickLine = ({ name, note, isChosen, onChange }: TickLineProps) => (
  <Choice isMany isChosen={isChosen} label={name} onChoose={() => onChange(!isChosen)}>
    <View style={{ flex: 1 }}>
      <Text>{name}</Text>
      {note && (
        <Text size="small" tone="muted">
          {note}
        </Text>
      )}
    </View>
  </Choice>
)

export function BackupDialog() {
  const { opened, withVideos, withSettings, choose, add, close, isBusy } = useBackupStore()
  if (!opened) return null
  const texts = backupTexts(opened)
  return (
    <Dialog title="Add this copy?" onClose={close}>
      <Text>{texts.about} Nothing of your list is deleted.</Text>
      {texts.canAddVideos ? (
        <TickLine
          name={texts.videos}
          note={texts.videosNote}
          isChosen={withVideos}
          onChange={(withVideos) => choose({ withVideos })}
        />
      ) : (
        <Text>{texts.videos}.</Text>
      )}
      <TickLine
        name={texts.settings}
        note={texts.settingsNote}
        isChosen={withSettings}
        onChange={(withSettings) => choose({ withSettings })}
      />
      <Button
        variant="default"
        disabled={isBusy || !(withVideos || withSettings)}
        onPress={() => void add()}
      >
        Add
      </Button>
      <Button onPress={close}>Cancel</Button>
    </Dialog>
  )
}
