import { Button } from '@/components/ui/button'
import { useAppStore } from '@shared/ui/app-store'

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
  const { settings, chooseSaveFolder, resetSaveFolder } = useAppStore()
  return (
    <>
      <Button onClick={() => void chooseSaveFolder()}>Change folder</Button>
      {settings?.saveFolderIsUsual === false && (
        <Button onClick={() => void resetSaveFolder()}>Use Downloads</Button>
      )}
    </>
  )
}

/** The folder and the button to change it, on one line. */
export function SaveFolderLine() {
  const { settings, chooseSaveFolder } = useAppStore()
  if (!settings) return null
  return (
    <div role="group" aria-label="Save folder" className="min-w-0">
      <div className="flex items-center gap-1.5">
        <p className="shrink-0 text-muted-foreground">Goes to</p>
        <p className="min-w-0 flex-1 truncate font-semibold" title={settings.saveFolder}>
          {settings.saveFolder}
        </p>
        <Button aria-label="Change folder" onClick={() => void chooseSaveFolder()}>
          Change
        </Button>
      </div>
      <FolderWarning />
    </div>
  )
}

function FolderWarning() {
  const isFound = useAppStore((state) => state.settings?.saveFolderFound !== false)
  if (isFound) return null
  return (
    <p role="alert" className="text-destructive">
      This folder was not found. Choose another one.
    </p>
  )
}
