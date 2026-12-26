import type { HistoryList } from '@shared/api'
import { countFiles } from '@shared/split'
import { useHistoryStore } from '@shared/ui/history-store'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Text } from '../ui/text'
import { share } from './share'

type SplitVideo = HistoryList[number] & { files: object[] }

/** The files of a video that was split into its chapters. Each one can be opened and shared. */
export function SavedFiles({ item }: { item: SplitVideo }) {
  const open = useHistoryStore((state) => state.open)
  const [isOpen, setIsOpen] = useState(false)
  const { title, files } = item
  const close = () => setIsOpen(false)
  return (
    <>
      <Button
        isSmall
        style={{ alignSelf: 'flex-start' }}
        accessibilityLabel={`Show files: ${title}`}
        onPress={() => setIsOpen(true)}
      >
        {`Show ${countFiles(files.length)}`}
      </Button>
      {isOpen && (
        <Sheet label={`Files: ${title}`} onClose={close}>
          <SheetTitle title={title}>
            <Button isSmall onPress={close}>
              Close
            </Button>
          </SheetTitle>
          {files.map(({ title: name, file, bytes }, index) => (
            <View key={index} style={{ gap: 6 }}>
              <Text isBold>{name}</Text>
              {bytes === null ? (
                <Text size="small" tone="error">
                  This file was moved, renamed or deleted.
                </Text>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    isSmall
                    accessibilityLabel={`Open file: ${name}`}
                    onPress={() => {
                      close()
                      void open(item, 'open', index)
                    }}
                  >
                    Open
                  </Button>
                  <Button
                    isSmall
                    accessibilityLabel={`Share: ${name}`}
                    onPress={() => {
                      close()
                      void share(file).then((problem) => useHistoryStore.setState({ problem }))
                    }}
                  >
                    Share
                  </Button>
                </View>
              )}
            </View>
          ))}
        </Sheet>
      )}
    </>
  )
}
