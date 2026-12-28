import type { HistoryList } from '@shared/api'
import { countFiles } from '@shared/facts/parts/split'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useOpenPiece } from '@shared/ui/listen/listen-view'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Text } from '../../ui/text'
import { share } from './share'

type SplitVideo = HistoryList[number] & { files: object[] }

/** The files of a video that was split into its chapters. Each one can be opened and shared. */
export function SavedFiles({ item }: { item: SplitVideo }) {
  const open = useOpenPiece(item)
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
          <SheetTitle title={title} onClose={close} />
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
                    accessibilityLabel={`${open.name}: ${name}`}
                    onPress={() => {
                      close()
                      open.run(index)
                    }}
                  >
                    {open.name === 'Play' ? 'Play' : 'Open'}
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
