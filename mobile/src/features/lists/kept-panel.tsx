import type { KeptList } from '@shared/api'
import { REMOVE_NOTE, useKeptChange } from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { useState } from 'react'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Alert } from '../../ui/text'
import { FollowTimes, NewVideos, saveWish } from './follow-form'

/** The quality and the folder of a list that the user keeps. */
export function KeptPanel() {
  const list = useKeptStore((state) => state.changing)
  return list && <Change key={list.id} list={list} />
}

function Change({ list }: { list: KeptList }) {
  const kept = useKeptChange(list)
  const { title, problem, close } = kept
  const [isAsked, setIsAsked] = useState(false)
  return (
    <Sheet
      label={title}
      onClose={close}
      footer={
        <>
          {problem && <Alert>{problem}</Alert>}
          <Button
            variant="default"
            disabled={!kept.canSave}
            onPress={() => void saveWish(kept.follow !== null, kept.saveChange)}
          >
            Save choice
          </Button>
        </>
      }
    >
      <SheetTitle title={title} onClose={close} />
      <NewVideos kept={kept} />
      <FollowTimes />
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
