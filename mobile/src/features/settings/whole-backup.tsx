import { dayInSentence } from '@shared/ui/common/date-text'
import { isRunning, useWholeBackup } from '@shared/ui/settings/whole-backup-store'
import { restoreTexts, workTexts } from '@shared/ui/settings/whole-backup-view'
import { useEffect } from 'react'
import { create } from 'zustand'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { Stack, Wrap } from '../../ui/layout'
import { SettingLine } from '../../ui/rows/line'
import { Alert, Status, Text } from '../../ui/text'
import { useHasDrive } from '../saved/share'
import { useHandOver } from './hand-over-store'
import { backUpNote, RESTORE_NOTE } from './hand-over-words'

const MORE = 'Choose more files'

/** While the user reads how to choose the files of a backup. */
const useAdvice = create(() => ({ isOpen: false }))

/** Hands the list and all files to Google Drive or another app, and copies them back from there. */
export function WholeBackupLine() {
  const { work, isBusy, isOpening, problem, load, stop, open } = useWholeBackup()
  const { look, ...handOver } = useHandOver()
  const hasDrive = useHasDrive()
  useEffect(() => void load(), [load])
  useEffect(look, [look])
  // The day of the last backup is another one now.
  useEffect(() => void (handOver.message && load()), [handOver.message, load])
  const lastAt = work?.lastAt ?? null
  const texts = work && workTexts(work)
  const lines = isOpening ? ['Looking at the backup'] : problem ? [] : (texts?.lines ?? [])
  const wrong = problem ?? handOver.problem ?? texts?.problem
  return (
    <SettingLine
      name="Back up and restore"
      value={lastAt === null ? undefined : `Last backup ${dayInSentence(lastAt)}`}
    >
      <Text>{backUpNote(hasDrive)}</Text>
      {handOver.message && <Status>{handOver.message}</Status>}
      {lines.length > 0 && (
        <Stack gap={4}>
          {lines.map((line, index) =>
            // The numbers change every second, and a screen reader would read each of them.
            work?.step === 'copying' ? (
              <Text key={index}>{line}</Text>
            ) : (
              <Status key={index}>{line}</Status>
            ),
          )}
        </Stack>
      )}
      {wrong && <Alert>{wrong}</Alert>}
      <Wrap>
        {isRunning(work) ? (
          <Button onPress={() => void stop()}>Stop</Button>
        ) : (
          <>
            <Button disabled={isBusy || handOver.isBusy} onPress={() => void handOver.open()}>
              Back up
            </Button>
            <Button
              disabled={isBusy || handOver.isBusy}
              onPress={() => useAdvice.setState({ isOpen: true })}
            >
              Restore from a backup
            </Button>
            {problem && (
              <Button disabled={isBusy} onPress={() => void open(true)}>
                {MORE}
              </Button>
            )}
          </>
        )}
      </Wrap>
    </SettingLine>
  )
}

/** How to choose the files, and then what is in them. */
export function RestoreDialog() {
  const { opened } = useWholeBackup()
  const { isOpen } = useAdvice()
  if (opened) return <Found opened={opened} />
  return isOpen ? <Advice /> : null
}

function Advice() {
  const { open } = useWholeBackup()
  const close = () => useAdvice.setState({ isOpen: false })
  return (
    <Dialog title="Restore from a backup" onClose={close}>
      {RESTORE_NOTE.map((text) => (
        <Text key={text}>{text}</Text>
      ))}
      <Button
        variant="default"
        onPress={() => {
          close()
          void open()
        }}
      >
        Choose files
      </Button>
      <Button onPress={close}>Cancel</Button>
    </Dialog>
  )
}

type Opened = NonNullable<ReturnType<typeof useWholeBackup.getState>['opened']>

function Found({ opened }: { opened: Opened }) {
  const { isBusy, restore, open, close } = useWholeBackup()
  const { lines, canRestore } = restoreTexts(opened)
  return (
    <Dialog title="Restore this backup?" onClose={() => void close()}>
      {lines.map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      {canRestore && (
        <Button variant="default" disabled={isBusy} onPress={() => void restore()}>
          Restore
        </Button>
      )}
      <Button disabled={isBusy} onPress={() => void open(true)}>
        {MORE}
      </Button>
      <Button disabled={isBusy} onPress={() => void close()}>
        {canRestore ? 'Cancel' : 'Close'}
      </Button>
    </Dialog>
  )
}
