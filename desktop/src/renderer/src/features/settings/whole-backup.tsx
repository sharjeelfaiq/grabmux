import { useEffect, useRef } from 'react'
import { useAppStore } from '@shared/ui/app/app-store'
import { dayInSentence } from '@shared/ui/common/date-text'
import { isRunning, useWholeBackup } from '@shared/ui/settings/whole-backup-store'
import {
  driveTexts,
  FOLDER_BACKUP_NOTE,
  restoreTexts,
  workTexts,
} from '@shared/ui/settings/whole-backup-view'
import { Buttons, Note, SettingLine } from '../../ui/rows/line'
import { Alert } from '../../ui/notice'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'

/** The buttons are others while something runs. Whoever has pressed one with the keyboard goes on at the first one. */
function useKeyboardStays(isRunning: boolean, isBusy: boolean) {
  const buttons = useRef<HTMLDivElement>(null)
  const before = useRef(isRunning)
  useEffect(() => {
    if (isBusy || before.current === isRunning) return
    before.current = isRunning
    if (document.activeElement !== document.body) return
    buttons.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [isRunning, isBusy])
  return buttons
}

/** Copies the list with all files into a folder, and brings them back from there. */
export function WholeBackupLine() {
  const { work, isBusy, isOpening, problem, load, chooseFolder, start, stop, open } =
    useWholeBackup()
  const { drive, findDrive, settings } = useAppStore()
  useEffect(() => void load(), [load])
  useEffect(() => void findDrive(), [findDrive])
  const buttons = useKeyboardStays(isRunning(work), isBusy)
  const { folder = null, lastAt = null } = work ?? {}
  const texts = work && workTexts(work)
  // What an earlier backup has done would only confuse beside the reason why this one cannot be opened.
  const lines = isOpening ? ['Looking at the backup'] : problem ? [] : (texts?.lines ?? [])
  return (
    <SettingLine
      name="Back up and restore"
      value={lastAt === null ? undefined : `Last backup ${dayInSentence(lastAt)}`}
    >
      <Note>{FOLDER_BACKUP_NOTE}</Note>
      {folder !== null && (
        <p>
          <span className="text-muted-foreground">Backup folder: </span>
          {folder}
        </p>
      )}
      {work &&
        driveTexts(work, !!settings?.saveFolderDrive).map((text) => <Note key={text}>{text}</Note>)}
      {lines.length > 0 && (
        <div
          role="status"
          // The numbers change every second, and a screen reader would read each of them.
          aria-live={work?.step === 'copying' ? 'off' : 'polite'}
          className="max-w-[62ch] space-y-1 tabular-nums"
        >
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
      {(problem ?? texts?.problem) && <Alert>{problem ?? texts?.problem}</Alert>}
      <div ref={buttons}>
        <Buttons>
          {isRunning(work) ? (
            <Button onClick={() => void stop()}>Stop</Button>
          ) : (
            <>
              {folder !== null && (
                <Button disabled={isBusy} onClick={() => void start()}>
                  Back up now
                </Button>
              )}
              {folder === null && drive && (
                <Button disabled={isBusy} onClick={() => void chooseFolder(true)}>
                  Use Google Drive
                </Button>
              )}
              <Button disabled={isBusy} onClick={() => void chooseFolder()}>
                {folder === null ? 'Choose a folder' : 'Change backup folder'}
              </Button>
              <Button disabled={isBusy} onClick={() => void open()}>
                Restore from a backup
              </Button>
            </>
          )}
        </Buttons>
      </div>
    </SettingLine>
  )
}

export function RestoreDialog() {
  const { opened, restore, close } = useWholeBackup()
  if (!opened) return null
  const { lines, canRestore } = restoreTexts(opened)
  return (
    <Dialog
      title="Restore this backup?"
      onClose={() => void close()}
      buttons={
        canRestore ? (
          <>
            <Button variant="default" onClick={() => void restore()}>
              Restore
            </Button>
            <Button onClick={() => void close()}>Cancel</Button>
          </>
        ) : (
          <Button variant="default" onClick={() => void close()}>
            Close
          </Button>
        )
      }
    >
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </Dialog>
  )
}
