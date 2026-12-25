import { useEffect, useState } from 'react'
import type { ListLink } from '@shared/list-link'
import { useChannelStore } from '@shared/ui/channel-store'
import { useSpaceProblem } from '@shared/ui/list-space'
import { useListStore, useListTexts } from '@shared/ui/list-store'
import { FailureMessage } from '@/components/failure-message'
import { GeneralQuality } from '@/components/general-quality'
import { ListRows } from '@/components/list-rows'
import { closePanel, Footer, Simple } from '@/components/panel-parts'
import { PanelTitle, Panel } from '@/components/ui/panel'
import { Button } from '@/components/ui/button'
import { RadioChoices } from '@/components/ui/radio-choices'
import { Tick } from '@/components/ui/tick'

/** The videos of a playlist or a channel, to choose which of them go to the queue. */
export function ListPanel({ list }: { list: ListLink }) {
  const { name, open, close } = useChannelStore()
  const { facts, refusal } = useListStore()
  useEffect(() => {
    void open(list)
    return close
  }, [list, open, close])
  const title = facts?.title ?? name
  if (title) return <Videos title={title} />
  return (
    <Simple
      title={refusal?.status === 'failed' ? `Problem with this ${list.kind}` : WORD[list.kind]}
    >
      {refusal ? (
        <Refusal onTryAgain={() => void open(list)} />
      ) : (
        <p role="status" className="text-muted-foreground">
          Reading the {list.kind}...
        </p>
      )}
    </Simple>
  )
}
const WORD = { playlist: 'Playlist', channel: 'Channel' }

/** Why the list is not shown. */
function Refusal({ onTryAgain }: { onTryAgain: () => void }) {
  const { refusal } = useListStore()
  if (refusal?.status === 'failed') {
    return (
      <FailureMessage
        failure={refusal.failure}
        onUpdate={onTryAgain}
        onTryAgain={onTryAgain}
        onReadAgain={onTryAgain}
        onAnotherLink={closePanel}
      />
    )
  }
  return (
    <p role="alert" className="text-destructive">
      {refusal?.message}
    </p>
  )
}

function Videos({ title }: { title: string }) {
  const { facts, progress, problem, empty } = useListTexts()
  const { entries, ticked, tick, isComplete, refusal, hasPlaylists } = useListStore()
  const { tab, choose, openPlaylist } = useChannelStore()
  return (
    <Panel label={title} onClose={closePanel} footer={hasPlaylists ? undefined : <SaveButtons />}>
      <div>
        <PanelTitle title={title}>
          <Button onClick={closePanel}>Close</Button>
        </PanelTitle>
        <p className="mt-1 text-sm text-muted-foreground">{facts}</p>
      </div>
      <ChannelParts />
      {refusal ? (
        <Refusal onTryAgain={() => void (tab && choose(tab))} />
      ) : isComplete && entries.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <>
          {!hasPlaylists && <Wishes />}
          <ListRows
            entries={entries}
            ticked={ticked}
            onTick={tick}
            onOpen={(link) => void openPlaylist(link)}
          />
        </>
      )}
      {progress && !refusal && (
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

/** Videos, Shorts and so on, for a channel. */
function ChannelParts() {
  const { tabs, tab, isInPlaylist, choose } = useChannelStore()
  if (isInPlaylist && tab) {
    return (
      <div>
        <Button onClick={() => void choose(tab)}>Back to the playlists</Button>
      </div>
    )
  }
  if (tabs.length < 2) return null
  return (
    <RadioChoices
      label="Parts of the channel"
      choices={tabs}
      chosen={tab}
      onChange={(tab) => void (tab && choose(tab))}
    />
  )
}

/** How the videos are saved, and which of them. */
function Wishes() {
  const { order } = useListTexts()
  const list = useListStore()
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <GeneralQuality {...list} />
      </div>
      <label className="flex cursor-pointer items-center gap-3">
        <Tick checked={list.isNumbered} onChange={list.number} />
        {order}
      </label>
      <Ticks />
    </>
  )
}

function SaveButtons() {
  const { count, canAdd, question } = useListTexts()
  const { asked, save, forgetAsked } = useListStore()
  if (asked && question) {
    return (
      <Footer
        note={
          <p role="alert" className="font-semibold">
            {question}
          </p>
        }
      >
        <Button
          variant="default"
          size="large"
          disabled={!canAdd}
          onClick={() => void save(asked.start)}
        >
          {asked.start ? 'Yes, download' : 'Yes, add'} {count}
        </Button>
        <Button size="large" onClick={forgetAsked}>
          Choose fewer
        </Button>
      </Footer>
    )
  }
  return (
    <Footer note={<FolderNote />}>
      <Button variant="default" size="large" disabled={!canAdd} onClick={() => void save(true)}>
        Download {count}
      </Button>
      <Button size="large" disabled={!canAdd} onClick={() => void save(false)}>
        Add to queue
      </Button>
    </Footer>
  )
}

/** What the videos take up, and whether there is room for them. */
function FolderNote() {
  const { size, folder } = useListTexts()
  const { problem } = useSpaceProblem()
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {folder} {size}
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
  const { of, tickAll, tickFirst, tickPlaces } = useListStore()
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
        {of === 'channel' &&
          [10, 50].map((count) => (
            <Button key={count} onClick={() => tickFirst(count)}>
              Newest {count}
            </Button>
          ))}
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
