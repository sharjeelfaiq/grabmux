import { useEffect, useState } from 'react'
import type { ListLink } from '@shared/list-link'
import { useSpaceProblem } from '@shared/ui/list-space'
import { useListStore, useListTexts } from '@shared/ui/list-store'
import { FailureMessage } from '@/components/failure-message'
import { GeneralQuality } from '@/components/general-quality'
import { ListRows } from '@/components/list-rows'
import { closePanel, Footer, Simple } from '@/components/panel-parts'
import { PanelTitle, Panel } from '@/components/ui/panel'
import { Button } from '@/components/ui/button'
import { Tick } from '@/components/ui/tick'

/** The videos of a playlist, to choose which of them go to the queue. */
export function ListPanel({ list }: { list: ListLink }) {
  const { facts, refusal, open, close } = useListStore()
  useEffect(() => {
    void open(list.url)
    return close
  }, [list.url, open, close])
  if (facts) return <Videos title={facts.title} />
  if (refusal?.status === 'failed') {
    const again = () => void open(list.url)
    return (
      <Simple title="Problem with this playlist">
        <FailureMessage
          failure={refusal.failure}
          onUpdate={again}
          onTryAgain={again}
          onReadAgain={again}
          onAnotherLink={closePanel}
        />
      </Simple>
    )
  }
  return (
    <Simple title="Playlist">
      {refusal ? (
        <p role="alert" className="text-destructive">
          {refusal.message}
        </p>
      ) : (
        <p role="status" className="text-muted-foreground">
          Reading the playlist...
        </p>
      )}
    </Simple>
  )
}

function Videos({ title }: { title: string }) {
  const { facts, progress, problem, count, canAdd } = useListTexts()
  const list = useListStore()
  const { entries, ticked, tick, isComplete, isNumbered, number, save } = list
  return (
    <Panel
      label={title}
      onClose={closePanel}
      footer={
        <Footer note={<FolderNote />}>
          <Button variant="default" size="large" disabled={!canAdd} onClick={() => void save(true)}>
            Download {count}
          </Button>
          <Button size="large" disabled={!canAdd} onClick={() => void save(false)}>
            Add to queue
          </Button>
        </Footer>
      }
    >
      <div>
        <PanelTitle title={title}>
          <Button onClick={closePanel}>Close</Button>
        </PanelTitle>
        <p className="mt-1 text-sm text-muted-foreground">{facts}</p>
      </div>
      {isComplete && entries.length === 0 ? (
        <p>This playlist has no videos.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <GeneralQuality {...list} />
          </div>
          <label className="flex cursor-pointer items-center gap-3">
            <Tick checked={isNumbered} onChange={number} />
            Number the files in the order of the playlist
          </label>
          <Ticks />
          <ListRows entries={entries} ticked={ticked} onTick={tick} />
        </>
      )}
      {progress && (
        <p role="status" className="text-sm text-muted-foreground">
          {progress}
        </p>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </Panel>
  )
}

/** What the videos take up, and whether there is room for them. */
function FolderNote() {
  const { size } = useListTexts()
  const { problem } = useSpaceProblem()
  return (
    <>
      <p className="text-sm text-muted-foreground">
        The files get a folder with the name of the playlist. {size}
      </p>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </>
  )
}

/** Ticks many videos with one press. */
function Ticks() {
  const { tickAll, tickPlaces } = useListStore()
  const [text, setText] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        setIsWrong(!tickPlaces(text))
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => tickAll(true)}>All</Button>
        <Button onClick={() => tickAll(false)}>None</Button>
        <input
          aria-label="Only these numbers"
          placeholder="5 to 20"
          value={text}
          onChange={({ target }) => {
            setText(target.value)
            setIsWrong(false)
          }}
          className="ml-auto h-9 w-28 min-w-0 rounded-md border border-input bg-muted px-3 placeholder:text-muted-foreground"
        />
        <Button type="submit" disabled={text.trim() === ''}>
          Only these
        </Button>
      </div>
      {isWrong && (
        <p role="alert" className="text-destructive">
          Write the numbers like 5 to 20, or 1, 4, 9.
        </p>
      )}
    </form>
  )
}
