import { useAppStore } from '@shared/ui/app-store'
import { useEffect, useState } from 'react'
import { DOWNLOADS, folderName } from '../platform/saving'
import { goBackToDownloads } from '../store/save-folder'
import { Button } from '../ui/button'
import { Alert, Text } from '../ui/text'
import { View } from 'react-native'

function useFolderName(folder: string | undefined): string {
  const [name, setName] = useState('')
  useEffect(() => {
    let isShown = true
    if (folder) void folderName(folder).then((name) => isShown && setName(name))
    return () => void (isShown = false)
  }, [folder])
  return name
}

/** The folder in use, with a warning when it is gone. */
export function SaveFolderPath() {
  const settings = useAppStore((state) => state.settings)
  const name = useFolderName(settings?.saveFolder)
  if (!settings) return null
  return (
    <>
      <Text>{name}</Text>
      <FolderWarning />
    </>
  )
}

export function ChangeFolderButton() {
  const { settings, chooseSaveFolder } = useAppStore()
  const isChosen = settings && settings.saveFolder !== DOWNLOADS
  return (
    <>
      <Button onPress={() => void chooseSaveFolder()}>Change folder</Button>
      {/* Android's picker does not offer Downloads itself. */}
      {isChosen && <Button onPress={() => void goBackToDownloads()}>Use Downloads</Button>}
    </>
  )
}

/** The folder and the button to change it, on one line. */
export function SaveFolderLine() {
  const { settings, chooseSaveFolder } = useAppStore()
  const name = useFolderName(settings?.saveFolder)
  if (!settings) return null
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text tone="muted">Goes to</Text>
        <Text isBold numberOfLines={1} style={{ flex: 1 }}>
          {name}
        </Text>
        <Button isSmall accessibilityLabel="Change folder" onPress={() => void chooseSaveFolder()}>
          Change
        </Button>
      </View>
      <FolderWarning />
    </View>
  )
}

function FolderWarning() {
  const isFound = useAppStore((state) => state.settings?.saveFolderFound !== false)
  if (isFound) return null
  return <Alert>This folder was not found. Choose another one.</Alert>
}
