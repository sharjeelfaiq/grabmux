import { BACKUP_NOTE, backupTexts, useBackupStore } from '@shared/ui/backup-store'
import { Row } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Tick } from '@/components/ui/tick'

/** One file with the history and the settings, for another PC or phone. */
export function BackupRow() {
  const { isBusy, message, problem, save, open } = useBackupStore()
  return (
    <Row
      name="Move to another device"
      note={BACKUP_NOTE}
      control={
        <>
          <Button disabled={isBusy} onClick={() => void save()}>
            Save a copy
          </Button>
          <Button disabled={isBusy} onClick={() => void open()}>
            Open a copy
          </Button>
        </>
      }
    >
      {message && <p role="status">{message}</p>}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </Row>
  )
}

interface TickLineProps {
  name: string
  note?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

const TickLine = ({ name, note, checked, onChange }: TickLineProps) => (
  <label className="mt-4 flex gap-3">
    <Tick checked={checked} onChange={onChange} />
    <span>
      {name}
      {note && <span className="block text-sm text-muted-foreground">{note}</span>}
    </span>
  </label>
)

export function BackupDialog() {
  const { opened, withVideos, withSettings, choose, add, close, isBusy } = useBackupStore()
  if (!opened) return null
  const texts = backupTexts(opened)
  return (
    <Dialog title="Add this copy?" onClose={close}>
      <p className="mt-2">{texts.about} Nothing of your list is deleted.</p>
      {texts.canAddVideos ? (
        <TickLine
          name={texts.videos}
          note={texts.videosNote}
          checked={withVideos}
          onChange={(withVideos) => choose({ withVideos })}
        />
      ) : (
        <p className="mt-4">{texts.videos}.</p>
      )}
      <TickLine
        name={texts.settings}
        note={texts.settingsNote}
        checked={withSettings}
        onChange={(withSettings) => choose({ withSettings })}
      />
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="default"
          disabled={isBusy || !(withVideos || withSettings)}
          onClick={() => void add()}
        >
          Add
        </Button>
        <Button onClick={close}>Cancel</Button>
      </div>
    </Dialog>
  )
}
