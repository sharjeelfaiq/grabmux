import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store/app-store'

/** The folder in use, with a warning when it is gone. */
export function SaveFolderPath() {
  const settings = useAppStore((state) => state.settings)
  if (!settings) return null
  return (
    <>
      <p className="truncate" title={settings.saveFolder}>
        {settings.saveFolder}
      </p>
      {!settings.saveFolderFound && (
        <p role="alert" className="text-destructive">
          This folder was not found. Choose another one.
        </p>
      )}
    </>
  )
}

export function ChangeFolderButton() {
  const chooseSaveFolder = useAppStore((state) => state.chooseSaveFolder)
  return <Button onClick={() => void chooseSaveFolder()}>Change folder</Button>
}
