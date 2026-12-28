import { FOLDER_LENGTH } from '@shared/api'
import { useFollowTimes } from '@shared/ui/lists/follow-texts'
import {
  COLLECTION_FOR_NEW,
  FOLDER_NOTE,
  useKeepList,
  useKeptChange,
} from '@shared/ui/lists/kept-lists'
import { words } from '@shared/ui/common/words'
import { GeneralQuality } from '@/features/video/general-quality'
import { closePanel } from '@/features/video/panel-parts'
import { Button } from '@/ui/button'
import { NativeSelect } from '@/ui/native-select'
import { Panel, PanelTitle } from '@/ui/panel'
import { TextField } from '@/ui/text-field'
import { WordChoices } from '@/ui/word-tabs'

/** Chooses how the open list is followed. It takes the place of the list until then. */
export function FollowStep({
  list,
  leave,
  follow,
}: NonNullable<ReturnType<typeof useKeepList>['step']>) {
  const kept = useKeptChange(list)
  const { name } = useKeepList()
  return (
    <Panel
      label={name}
      depth={1}
      onBack={leave}
      onClose={closePanel}
      footer={
        <>
          {kept.problem && (
            <p role="alert" className="text-destructive">
              {kept.problem}
            </p>
          )}
          <Button
            variant="default"
            size="large"
            disabled={!kept.canSave}
            onClick={() => void follow()}
          >
            Follow
          </Button>
        </>
      }
    >
      <PanelTitle title={name} onBack={leave} onClose={closePanel} />
      <p className="wrap-anywhere">{kept.title}</p>
      <FollowTimes />
      <NewVideos kept={kept} />
    </Panel>
  )
}

/** Whether and when the new videos of a list are saved by themselves. */
export function FollowTimes() {
  const { name, choices, chosen, choose, note, time } = useFollowTimes()
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">{name}</h3>
      <WordChoices label={name} choices={choices} chosen={chosen} onChange={choose} />
      {time && (
        <label className="flex items-center justify-between gap-4">
          {time.name}
          <TextField
            type="time"
            className="w-36"
            value={time.at}
            onChange={({ target }) => target.value && time.choose(target.value)}
          />
        </label>
      )}
      <p className="text-sm text-muted-foreground">{note}</p>
      {time && <p className="text-sm text-muted-foreground">{words.untilFollowed}</p>}
    </div>
  )
}

/** The quality of the new videos, and where they go. */
export function NewVideos({ kept }: { kept: ReturnType<typeof useKeptChange> }) {
  return (
    <>
      <GeneralQuality {...kept} />
      {kept.hasFolder && (
        <>
          <label className="grid gap-1">
            <span className="text-sm text-muted-foreground">Folder in the save folder</span>
            <TextField
              value={kept.folder}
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
    </>
  )
}
