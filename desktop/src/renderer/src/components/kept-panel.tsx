import { useState } from 'react'
import { FOLDER_LENGTH, type KeptList } from '@shared/api'
import {
  COLLECTION_FOR_NEW,
  FOLDER_NOTE,
  FOLLOW_NOTE,
  FOLLOW_TIMES,
  REMOVE_NOTE,
  useKeptChange,
} from '@shared/ui/lists/kept-lists'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { words } from '@shared/ui/common/words'
import { GeneralQuality } from '@/components/general-quality'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { Switch } from '@/components/ui/switch'
import { TextField } from '@/components/ui/text-field'
import { WordChoices } from '@/components/ui/word-tabs'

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
      <PanelTitle title={title} onClose={close} />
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
      {kept.collections.length > 0 && (
        <label className="flex items-center justify-between gap-4 border-t border-border pt-4">
          {COLLECTION_FOR_NEW}
          <NativeSelect
            className="min-w-30"
            value={kept.inCollection}
            onChange={({ target }) => kept.putInCollection(Number(target.value))}
          >
            {kept.collections.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      <FollowChoice />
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

/** Whether and when the new videos of the list are saved by themselves. */
function FollowChoice() {
  const { follow, chooseFollow } = useKeptStore()
  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex items-center justify-between gap-4">
        <span className="font-semibold">Save new videos by itself</span>
        <Switch
          label="Save new videos by itself"
          isOn={follow !== null}
          onChange={(isOn) => chooseFollow(isOn ? {} : null)}
        />
      </div>
      <p className="text-sm text-muted-foreground">{FOLLOW_NOTE}</p>
      {follow && (
        <>
          <WordChoices
            label="How often Grabmux looks"
            choices={FOLLOW_TIMES}
            chosen={follow.every}
            onChange={(every) => chooseFollow({ every })}
          />
          <label className="flex items-center justify-between gap-4">
            Look at
            <TextField
              type="time"
              className="w-36"
              value={follow.at}
              onChange={({ target }) => target.value && chooseFollow({ at: target.value })}
            />
          </label>
          <p className="text-sm text-muted-foreground">{words.untilFollowed}</p>
        </>
      )}
    </div>
  )
}
