import { Button } from '@/ui/button'
import { useAppStore } from '@shared/ui/app/app-store'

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
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => void chooseSaveFolder()}>Change folder</Button>
      {settings?.saveFolderIsUsual === false && (
        <Button onClick={() => void resetSaveFolder()}>Use Downloads</Button>
      )}
    </div>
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
  return (
    <p role="alert" className="text-destructive">
      This folder was not found. Choose another one.
    </p>
  )
}
