import { useAppStore } from '@shared/ui/app/app-store'
import { useEffect, useState } from 'react'
import { folderName } from '../../platform/saving'
import { Button } from '../../ui/button'
import { Pressable } from '../../ui/pressable'
import { Alert, Text } from '../../ui/text'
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

export const useSaveFolder = (): string =>
  useFolderName(useAppStore((state) => state.settings?.saveFolder))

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
  const { settings, chooseSaveFolder, resetSaveFolder } = useAppStore()
  return (
    <>
      <Button onPress={() => void chooseSaveFolder()}>Change folder</Button>
      {/* Android's picker does not offer Downloads itself. */}
      {settings?.saveFolderIsUsual === false && (
        <Button onPress={() => void resetSaveFolder()}>Use Downloads</Button>
      )}
    </>
  )
}

/** Below the main button: where the file goes. A press on the folder chooses another one. */
export function SaveFolderLine() {
  const { settings, chooseSaveFolder } = useAppStore()
  const name = useFolderName(settings?.saveFolder)
  if (!settings) return null
  return (
    <View>
      <Pressable
        inset={{ x: -8 }}
        accessibilityRole="button"
        accessibilityLabel={`Goes to ${name}. Change folder`}
        onPress={() => void chooseSaveFolder()}
        style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}
      >
        <Text size="small" tone="muted" style={{ flexShrink: 0 }}>
          Goes to{' '}
        </Text>
        <Text
          size="small"
          numberOfLines={1}
          style={{ flexShrink: 1, textDecorationLine: 'underline' }}
        >
          {name}
        </Text>
      </Pressable>
      <FolderWarning />
    </View>
  )
}

function FolderWarning() {
  const isFound = useAppStore((state) => state.settings?.saveFolderFound !== false)
  if (isFound) return null
  return <Alert>This folder was not found. Choose another one.</Alert>
}
