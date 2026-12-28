import { useState } from 'react'
import type { KeptList } from '@shared/api'
import { REMOVE_NOTE, useKeptChange } from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { Button } from '@/ui/button'
import { Panel, PanelTitle } from '@/ui/panel'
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
      label={title}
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
      <PanelTitle title={title} onClose={close} />
      <NewVideos kept={kept} />
      <div className="border-t border-border pt-4">
        <FollowTimes />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button onClick={kept.showAll}>Show the whole list</Button>
        {!isAsked && <Button onClick={() => setIsAsked(true)}>Remove list</Button>}
      </div>
      {isAsked && (
        <div role="alert" className="space-y-3">
          <p>{REMOVE_NOTE}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void kept.remove(list.id)}>Yes, remove list</Button>
            <Button onClick={() => setIsAsked(false)}>Keep it</Button>
          </div>
        </div>
      )}
    </Panel>
  )
}
