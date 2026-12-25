import { FOLDER_LENGTH, type KeptList } from '@shared/api'
import { FOLDER_NOTE, REMOVE_NOTE, useKeptChange } from '@shared/ui/kept-lists'
import { useKeptStore } from '@shared/ui/kept-store'
import { useState } from 'react'
import { Button } from '../ui/button'
import { Stack, Wrap } from '../ui/layout'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Alert, Text } from '../ui/text'
import { TextField } from '../ui/text-field'
import { GeneralQuality } from './general-quality'

/** The quality and the folder of a list that the user keeps. */
export function KeptPanel() {
  const list = useKeptStore((state) => state.changing)
  return list && <Change key={list.id} list={list} />
}

function Change({ list }: { list: KeptList }) {
  const kept = useKeptChange(list)
  const { title, folder, problem, close } = kept
  const [isAsked, setIsAsked] = useState(false)
  return (
    <Sheet
      label={title}
      onClose={close}
      footer={
        <>
          {problem && <Alert>{problem}</Alert>}
          <Button variant="default" disabled={!kept.canSave} onPress={() => void kept.saveChange()}>
            Save choice
          </Button>
        </>
      }
    >
      <SheetTitle title={title}>
        <Button isSmall onPress={close}>
          Close
        </Button>
      </SheetTitle>
      <GeneralQuality {...kept} />
      {kept.hasFolder && (
        <>
          <Stack gap={4}>
            <Text size="small" tone="muted">
              Folder in the save folder
            </Text>
            <TextField
              accessibilityLabel="Folder in the save folder"
              value={folder}
              maxLength={FOLDER_LENGTH}
              onChangeText={kept.nameFolder}
            />
          </Stack>
          <Text size="small" tone="muted">
            {FOLDER_NOTE}
          </Text>
        </>
      )}
      {isAsked ? (
        <Stack>
          <Alert>{REMOVE_NOTE}</Alert>
          <Wrap>
            <Button onPress={() => void kept.remove(list.id)}>Yes, remove list</Button>
            <Button onPress={() => setIsAsked(false)}>Keep it</Button>
          </Wrap>
        </Stack>
      ) : (
        <Wrap>
          <Button onPress={kept.showAll}>Show the whole list</Button>
          <Button onPress={() => setIsAsked(true)}>Remove list</Button>
        </Wrap>
      )}
    </Sheet>
  )
}
