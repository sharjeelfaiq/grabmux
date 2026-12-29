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
import { VideoParts } from '@/ui/rows/video-parts'
import { Button } from '@/ui/button'
import { Chips } from '@/ui/chips'
import { TickRow } from '@/ui/choice'
import { Alert } from '@/ui/notice'
import { BLOCK } from '@/ui/rows/block'
import { LineButton } from '@/ui/line-button'
import { RemoveDialog } from '@/ui/dialog'
import { Panel } from '@/ui/panel'
import { Field } from '@/ui/text-field'
import { Title } from '@/ui/title'

/** How many videos are drawn at first, and with each press. */
const STEP = 50

/** The names of the collections above the saved videos, once there is one. */
export function CollectionLine() {
  const line = useCollectionLine()
  if (!line) return null
  return (
    <div className="flex items-center gap-4">
      {/* Many of them stay on one line, which can be scrolled. */}
      <div className="-m-1 min-w-0 overflow-x-auto p-1 [scrollbar-width:thin] [&_button]:shrink-0 [&>div]:flex-nowrap">
        <Chips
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
  if (shown?.step === 'videos') return <OfVideos />
  if (shown?.step === 'one') return <One key={shown.id} id={shown.id} />
  return shown && <All />
}

function OfVideos() {
  const close = useCollectionStore((state) => state.closeCollections)
  const { rows, subject } = useCollectionList()
  return (
    <Panel
      title={COLLECTIONS}
      onClose={close}
      footer={
        <Button variant="default" size="large" onClick={close}>
          Done
        </Button>
      }
    >
      <Title className="line-clamp-2 font-semibold wrap-anywhere">{subject}</Title>
      {rows.length > 0 && (
        <ul aria-label={COLLECTIONS} className={`shrink-0 ${BLOCK}`}>
          {rows.map(({ id, name, count, isChosen, toggle }) => (
            <li key={id}>
              <TickRow checked={isChosen} onChange={toggle}>
                <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{name}</span>
                <span className="text-sm text-muted-foreground tabular-nums">{count}</span>
              </TickRow>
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
    <Panel title={COLLECTIONS} onClose={close}>
      <ul aria-label={COLLECTIONS} className={`shrink-0 ${BLOCK}`}>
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
  const { name, nameLength, typeName, make, canMake, full, problem, isTaken } = useCollectionList()
  return (
    <>
      {make ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            make()
          }}
        >
          <Field
            label="Name of a new collection"
            value={name}
            maxLength={nameLength}
            problem={isTaken && problem}
            onChange={({ target }) => typeName(target.value)}
            beside={
              <Button type="submit" disabled={!canMake}>
                {action}
              </Button>
            }
          />
        </form>
      ) : (
        <p>{full}</p>
      )}
      {problem && !isTaken && <Alert>{problem}</Alert>}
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
      title={one.title}
      onBack={showCollections}
      onClose={close}
      depth={1}
      footer={
        <>
          {one.problem && !one.isTaken && <Alert>{one.problem}</Alert>}
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground tabular-nums">{one.size}</p>
            <Button variant="default" size="large" disabled={!one.canSave} onClick={one.save}>
              Save choice
            </Button>
          </div>
        </>
      }
    >
      {!one.isFavourites && <Rename one={one} />}
      <div>
        <Field
          label="Search your saved videos"
          type="search"
          value={one.words}
          onChange={({ target }) => one.typeWords(target.value)}
        />
      </div>
      {videos.length === 0 && (
        <p role="status">{one.hasVideos ? 'No title has these words.' : 'Nothing is saved yet.'}</p>
      )}
      <ul aria-label="Saved videos" className={`shrink-0 ${BLOCK}`}>
        {videos.slice(0, count).map((item) => (
          <li key={item.id}>
            <TickRow checked={chosen.has(item.id)} onChange={() => one.toggle(item.id)}>
              <VideoParts videoId={item.videoId} title={item.title} facts={shortFacts(item)} />
            </TickRow>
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
      <Field
        label="Name"
        value={one.name}
        maxLength={one.nameLength}
        problem={one.isTaken && one.problem}
        onChange={({ target }) => one.typeName(target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button disabled={!one.up} onClick={() => one.up?.()}>
          Move up
        </Button>
        <Button disabled={!one.down} onClick={() => one.down?.()}>
          Move down
        </Button>
        <Button onClick={() => setIsAsked(true)}>Remove collection</Button>
      </div>
      {isAsked && (
        <RemoveDialog
          title="Remove this collection?"
          keep="Keep the collection"
          remove="Remove the collection"
          onClose={() => setIsAsked(false)}
          onRemove={one.remove}
        >
          <p>{REMOVE_COLLECTION_NOTE}</p>
        </RemoveDialog>
      )}
    </>
  )
}
