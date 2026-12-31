import { useEffect, useState } from 'react'
import { Button } from '@/ui/button'
import { useAppStore } from '@shared/ui/app/app-store'
import { Alert } from '@/ui/notice'
import { Note } from '@/ui/rows/line'

/** The folder in use, with a warning when it is gone. */
export function SaveFolderPath() {
  const settings = useAppStore((state) => state.settings)
  if (!settings) return null
  return (
    <>
      <p className="truncate" title={settings.saveFolder}>
        {settings.saveFolder}
      </p>
      <FolderWarning />
    </>
  )
}

export function ChangeFolderButton() {
  const { settings, drive, chooseSaveFolder, resetSaveFolder, findDrive, saveInDrive } =
    useAppStore()
  const [hasFailed, setHasFailed] = useState(false)
  useEffect(() => void findDrive(), [findDrive])
  const offered = settings?.saveFolderDrive === null ? drive : null
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void chooseSaveFolder()}>Change folder</Button>
        {settings?.saveFolderIsUsual === false && (
          <Button onClick={() => void resetSaveFolder()}>Use Downloads</Button>
        )}
        {offered && (
          <Button onClick={() => void saveInDrive().then((isDone) => setHasFailed(!isDone))}>
            Use Google Drive
          </Button>
        )}
      </div>
      {offered && <Note>Found on this PC: {offered.folder}</Note>}
      {offered && hasFailed && (
        <Alert>Google Drive cannot be used now. Open it and try again, or change the folder.</Alert>
      )}
    </div>
  )
}

/** What is different while the save folder is in Google Drive. */
export function DriveNote() {
  const drive = useAppStore((state) => state.settings?.saveFolderDrive)
  if (!drive) return null
  return (
    <Note>
      This folder is in Google Drive. Grabmux works on this PC first, so Drive gets only finished
      files. Grabmux cannot see when Drive has copied them to your account.
      {drive === 'virtual' && ' This drive takes no file over 4 GB.'}
    </Note>
  )
}

/** Below the main button: where the file goes. A press on the folder chooses another one. */
export function SaveFolderLine() {
  const { settings, chooseSaveFolder } = useAppStore()
  if (!settings) return null
  const { saveFolder } = settings
  return (
    <div role="group" aria-label="Save folder" className="min-w-0 text-sm">
      <button
        type="button"
        aria-label={`Goes to ${saveFolder}. Change folder`}
        onClick={() => void chooseSaveFolder()}
        className="-mx-2 flex min-h-9 max-w-[calc(100%+16px)] items-center gap-1 rounded-md px-2 hover:bg-muted"
      >
        <span className="shrink-0 text-muted-foreground">Goes to</span>
        <span className="truncate font-semibold" title={saveFolder}>
          {saveFolder}
        </span>
      </button>
      <FolderWarning />
    </div>
  )
}

export function FolderWarning() {
  const isFound = useAppStore((state) => state.settings?.saveFolderFound !== false)
  if (isFound) return null
  return <Alert>This folder was not found. Choose another one.</Alert>
}
