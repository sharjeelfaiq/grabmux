import { useState } from 'react'
import { FOLDER_LENGTH, type KeptList } from '@shared/api'
import { FOLDER_NOTE, REMOVE_NOTE, useKeptChange } from '@shared/ui/kept-lists'
import { useKeptStore } from '@shared/ui/kept-store'
import { GeneralQuality } from '@/components/general-quality'
import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { TextField } from '@/components/ui/text-field'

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
      <PanelTitle title={title}>
        <Button onClick={close}>Close</Button>
      </PanelTitle>
      <GeneralQuality {...kept} />
      {kept.hasFolder && (
        <>
          <label className="grid gap-1">
            <span className="text-sm text-muted-foreground">Folder in the save folder</span>
            <TextField
              value={folder}
              maxLength={FOLDER_LENGTH}
              onChange={({ target }) => kept.nameFolder(target.value)}
            />
          </label>
          <p className="text-sm text-muted-foreground">{FOLDER_NOTE}</p>
        </>
      )}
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
