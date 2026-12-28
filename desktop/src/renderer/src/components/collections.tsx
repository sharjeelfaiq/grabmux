import { useState } from 'react'
import {
  COLLECTIONS,
  COLLECTIONS_NOTE,
  REMOVE_COLLECTION_NOTE,
  useCollection,
  useCollectionLine,
  useCollectionList,
  useCollectionStore,
} from '@shared/ui/saved/collection-store'
import { shortFacts } from '@shared/ui/saved/history-list'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { SavedPicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { LineButton } from '@/components/ui/line-button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { TextField } from '@/components/ui/text-field'
import { Tick } from '@/components/ui/tick'
import { WordTabs } from '@/components/ui/word-tabs'

/** How many videos are drawn at first, and with each press. */
const STEP = 50
const ROW = '-mx-2 flex items-center gap-3 rounded-md p-2 hover:bg-muted'

/** The names of the collections above the saved videos, once there is one. */
export function CollectionLine() {
  const line = useCollectionLine()
  if (!line) return null
  return (
    <div className="flex items-center gap-4">
      {/* Many of them stay on one line, which can be scrolled. */}
      <div className="-m-1 min-w-0 overflow-x-auto p-1 [scrollbar-width:thin] [&>div]:flex-nowrap">
        <WordTabs
          label={COLLECTIONS}
          choices={line.choices}
          chosen={line.chosen}
          onChange={line.choose}
        />
      </div>
      <Button variant="plain" aria-label="Edit collections" onClick={line.edit}>
        Edit
      </Button>
    </div>
  )
}

/** The collections of one video, all collections, or one of them. */
export function CollectionPanel() {
  const shown = useCollectionStore((state) => state.shown)
  if (shown?.step === 'video') return <OfVideo item={shown.item} />
  if (shown?.step === 'one') return <One key={shown.id} id={shown.id} />
  return shown && <All />
}

function OfVideo({ item }: { item: SavedVideo }) {
  const close = useCollectionStore((state) => state.closeCollections)
  const { rows } = useCollectionList()
  return (
    <Panel
      label={COLLECTIONS}
      onClose={close}
      footer={
        <Button variant="default" size="large" onClick={close}>
          Done
        </Button>
      }
    >
      <PanelTitle title={COLLECTIONS} onClose={close} />
      <p className="line-clamp-2 font-semibold wrap-anywhere">{item.title}</p>
      {rows.length > 0 && (
        <ul aria-label={COLLECTIONS}>
          {rows.map(({ id, name, count, isChosen, toggle }) => (
            <li key={id}>
              <label className={ROW}>
                <Tick checked={isChosen} onChange={toggle} />
                <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{name}</span>
                <span className="text-sm text-muted-foreground tabular-nums">{count}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <NewCollection action="Make and add" />
    </Panel>
  )
}

function All() {
  const { closeCollections: close, showOne } = useCollectionStore()
  const { rows } = useCollectionList()
  return (
    <Panel label={COLLECTIONS} onClose={close}>
      <PanelTitle title={COLLECTIONS} onClose={close} />
      <ul aria-label={COLLECTIONS} className="-mx-3">
        {rows.map(({ id, name, count }) => (
          <li key={id}>
            <LineButton name={name} value={count} onClick={() => showOne(id)} />
          </li>
        ))}
      </ul>
      <NewCollection action="Make" />
    </Panel>
  )
}

function NewCollection({ action }: { action: string }) {
  const { name, nameLength, typeName, make, canMake, full, problem } = useCollectionList()
  return (
    <>
      {make ? (
        <form
          className="grid gap-1"
          onSubmit={(event) => {
            event.preventDefault()
            make()
          }}
        >
          <label htmlFor="new-collection" className="text-sm text-muted-foreground">
            Name of a new collection
          </label>
          <div className="flex gap-2">
            <TextField
              id="new-collection"
              className="flex-1"
              value={name}
              maxLength={nameLength}
              onChange={({ target }) => typeName(target.value)}
            />
            <Button type="submit" disabled={!canMake}>
              {action}
            </Button>
          </div>
        </form>
      ) : (
        <p>{full}</p>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <p className="text-sm text-muted-foreground">{COLLECTIONS_NOTE}</p>
    </>
  )
}

function One({ id }: { id: number }) {
  const { closeCollections: close, showCollections } = useCollectionStore()
  const one = useCollection(id)
  const [count, setCount] = useState(STEP)
  const { videos, chosen } = one
  return (
    <Panel
      label={one.title}
      onBack={showCollections}
      onClose={close}
      depth={1}
      footer={
        <>
          {one.problem && (
            <p role="alert" className="text-destructive">
              {one.problem}
            </p>
          )}
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground tabular-nums">{one.size}</p>
            <Button variant="default" size="large" disabled={!one.canSave} onClick={one.save}>
              Save choice
            </Button>
          </div>
        </>
      }
    >
      <PanelTitle title={one.title} onBack={showCollections} onClose={close} />
      {!one.isFavourites && <Rename one={one} />}
      <label className="grid gap-1 border-t border-border pt-4">
        <span className="text-sm text-muted-foreground">Search your saved videos</span>
        <TextField
          type="search"
          value={one.words}
          onChange={({ target }) => one.typeWords(target.value)}
        />
      </label>
      {videos.length === 0 && (
        <p role="status">{one.hasVideos ? 'No title has these words.' : 'Nothing is saved yet.'}</p>
      )}
      <ul aria-label="Saved videos" className="space-y-1">
        {videos.slice(0, count).map((item) => (
          <li key={item.id}>
            <label className={ROW}>
              <Tick checked={chosen.has(item.id)} onChange={() => one.toggle(item.id)} />
              <span className="w-20 shrink-0">
                <SavedPicture videoId={item.videoId} />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="line-clamp-2 font-semibold wrap-anywhere">{item.title}</span>
                <span className="text-muted-foreground tabular-nums">{shortFacts(item)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {videos.length > count && (
        <Button className="self-start" onClick={() => setCount(count + STEP)}>
          Show more
        </Button>
      )}
    </Panel>
  )
}

/** Its name and its place, and how to remove it. */
function Rename({ one }: { one: ReturnType<typeof useCollection> }) {
  const [isAsked, setIsAsked] = useState(false)
  return (
    <>
      <label className="grid gap-1">
        <span className="text-sm text-muted-foreground">Name</span>
        <TextField
          value={one.name}
          maxLength={one.nameLength}
          onChange={({ target }) => one.typeName(target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!one.up} onClick={() => one.up?.()}>
          Move up
        </Button>
        <Button disabled={!one.down} onClick={() => one.down?.()}>
          Move down
        </Button>
        {!isAsked && <Button onClick={() => setIsAsked(true)}>Remove collection</Button>}
      </div>
      {isAsked && (
        <div role="alert" className="space-y-3">
          <p>{REMOVE_COLLECTION_NOTE}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={one.remove}>Yes, remove collection</Button>
            <Button onClick={() => setIsAsked(false)}>Keep it</Button>
          </div>
        </div>
      )}
    </>
  )
}
