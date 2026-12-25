import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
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
  const chooseSaveFolder = useAppStore((state) => state.chooseSaveFolder)
  return <Button onClick={() => void chooseSaveFolder()}>Change folder</Button>
}

/** The folder and a link to change it, without taking room for a button. */
export function SaveFolderLine({ className }: { className?: string }) {
  const { settings, chooseSaveFolder } = useAppStore()
  if (!settings) return null
  return (
    <div role="group" aria-label="Save folder" className={cn('min-w-0', className)}>
      <div className="flex items-baseline gap-2">
        <p className="shrink-0 text-muted-foreground">Save to</p>
        <p className="truncate" title={settings.saveFolder}>
          {settings.saveFolder}
        </p>
        <button
          type="button"
          aria-label="Change folder"
          onClick={() => void chooseSaveFolder()}
          className="shrink-0 py-1 underline underline-offset-3 hover:text-muted-foreground"
        >
          Change
        </button>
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
