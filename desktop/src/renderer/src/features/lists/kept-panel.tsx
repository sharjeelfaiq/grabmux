import { useState } from 'react'
import type { KeptList } from '@shared/api'
import { REMOVE_NOTE, useKeptChange } from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { Button } from '@/ui/button'
import { RemoveDialog } from '@/ui/dialog'
import { Panel } from '@/ui/panel'
import { FollowTimes, NewVideos } from './follow-form'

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
    <Panel
      title={title}
      onClose={close}
      footer={
        <>
          {problem && (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          )}
          <Button
            variant="default"
            size="large"
            disabled={!kept.canSave}
            onClick={() => void kept.saveChange()}
          >
            Save choice
          </Button>
        </>
      }
    >
      <NewVideos kept={kept} />
      <FollowTimes />
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={kept.showAll}>Show the whole list</Button>
        <Button onClick={() => setIsAsked(true)}>Remove list</Button>
      </div>
      {isAsked && (
        <RemoveDialog
          title="Remove this list?"
          keep="Keep the list"
          remove="Remove the list"
          onClose={() => setIsAsked(false)}
          onRemove={() => void kept.remove(list.id)}
        >
          <p className="font-semibold">{title}</p>
          <p>{REMOVE_NOTE}</p>
        </RemoveDialog>
      )}
    </Panel>
  )
}
