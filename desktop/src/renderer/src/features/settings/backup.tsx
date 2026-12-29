import { useEffect } from 'react'
import { BACKUP_NOTE, backupTexts, useBackupStore } from '@shared/ui/settings/backup-store'
import { useTextsForCopy, watchKeptTexts } from '@shared/ui/text/kept-texts'
import { Buttons, Note, SettingLine } from '../../ui/rows/line'
import { Alert } from '../../ui/notice'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { TickRow } from '@/ui/choice'

/** One file with the history and the settings, for another PC or phone. */
export function BackupLine() {
  const { isBusy, message, problem, withTexts, choose, save, open } = useBackupStore()
  const texts = useTextsForCopy()
  useEffect(watchKeptTexts, [])
  return (
    <SettingLine name="Move to another device">
      <Note>{BACKUP_NOTE}</Note>
      {texts && (
        <TickLine
          name={texts}
          checked={withTexts}
          onChange={(withTexts) => choose({ withTexts })}
        />
      )}
      <Buttons>
        <Button disabled={isBusy} onClick={() => void save()}>
          Save a copy
        </Button>
        <Button disabled={isBusy} onClick={() => void open()}>
          Open a copy
        </Button>
      </Buttons>
      {message && <p role="status">{message}</p>}
      {problem && <Alert>{problem}</Alert>}
    </SettingLine>
  )
}

interface TickLineProps {
  name: string
  note?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

const TickLine = ({ name, note, checked, onChange }: TickLineProps) => (
  <TickRow className="mt-4 items-start" checked={checked} onChange={onChange}>
    <span>
      {name}
      {note && <span className="block text-sm text-muted-foreground">{note}</span>}
    </span>
  </TickRow>
)

export function BackupDialog() {
  const { opened, withVideos, withSettings, choose, add, close, isBusy } = useBackupStore()
  if (!opened) return null
  const texts = backupTexts(opened)
  return (
    <Dialog
      title="Add this copy?"
      onClose={close}
      buttons={
        <>
          <Button
            variant="default"
            disabled={isBusy || !(withVideos || withSettings)}
            onClick={() => void add()}
          >
            Add
          </Button>
          <Button onClick={close}>Cancel</Button>
        </>
      }
    >
      <p>{texts.about} Nothing of your list is deleted.</p>
      {texts.canAddVideos ? (
        <TickLine
          name={texts.videos}
          note={texts.videosNote}
          checked={withVideos}
          onChange={(withVideos) => choose({ withVideos })}
        />
      ) : (
        <p>{texts.videos}.</p>
      )}
      <TickLine
        name={texts.settings}
        note={texts.settingsNote}
        checked={withSettings}
        onChange={(withSettings) => choose({ withSettings })}
      />
    </Dialog>
  )
}
