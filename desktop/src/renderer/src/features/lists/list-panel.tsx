import { useEffect } from 'react'
import { useChannelStore, type OpenedList } from '@shared/ui/lists/channel-store'
import { useKeepList } from '@shared/ui/lists/kept-lists'
import { useSpaceProblem } from '@shared/ui/lists/list-space'
import { useListStore } from '@shared/ui/lists/list-store'
import { useListTexts, waitingTexts } from '@shared/ui/lists/list-texts'
import { FailureMessage } from '@/features/problems/failure-message'
import { FollowStep } from './follow-form'
import { KeepList } from './kept-lists'
import { ListChoices } from './list-choices'
import { ListRows } from './list-rows'
import { BackToResults, closePanel, Footer, Simple } from '@/features/video/panel-parts'
import { PanelTitle, Panel } from '@/ui/panel'
import { Button } from '@/ui/button'
import { WordChoices } from '@/ui/word-tabs'

/** The videos of a playlist or a channel, to choose which of them go to the queue. */
export function ListPanel({ opened }: { opened: OpenedList }) {
  const { name, open, close } = useChannelStore()
  const list = useListStore()
  useEffect(() => {
    void open(opened)
    return close
  }, [opened, open, close])
  const known = list.facts?.title ?? name
  if (known) return <Videos title={known} />
  const { title, reading } = waitingTexts(opened, list)
  return (
    <Simple title={title} isWaiting={!list.refusal}>
      {list.refusal ? (
        <Refusal onTryAgain={() => void open(opened)} />
      ) : (
        <p role="status" className="text-muted-foreground">
          {reading}
        </p>
      )}
    </Simple>
  )
}

/** Why the list is not shown. */
function Refusal({ onTryAgain }: { onTryAgain: () => void }) {
  const { refusal } = useListStore()
  if (refusal?.status === 'failed') {
    return (
      <FailureMessage
        failure={refusal.failure}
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
  const { facts, progress, problem, empty, videos } = useListTexts()
  const { entries, ticked, tick, isComplete, refusal, hasPlaylists } = useListStore()
  const { tab, choose, openPlaylist } = useChannelStore()
  const { step } = useKeepList()
  if (step) return <FollowStep {...step} />
  return (
    <Panel label={title} onClose={closePanel} footer={hasPlaylists ? undefined : <SaveButtons />}>
      <div>
        <PanelTitle title={title} onClose={closePanel} />
        <p className="mt-1 text-sm text-muted-foreground">{facts}</p>
      </div>
      <BackToResults />
      <ChannelParts />
      <KeepList />
      {refusal ? (
        <Refusal onTryAgain={() => void (tab && choose(tab))} />
      ) : isComplete && entries.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <>
          {!hasPlaylists && <ListChoices />}
          {isComplete && videos.length === 0 ? (
            <p>{empty}</p>
          ) : (
            <ListRows
              videos={videos}
              ticked={ticked}
              onTick={tick}
              onOpen={(link) => void openPlaylist(link)}
            />
          )}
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
    <WordChoices
      label="Parts of the channel"
      choices={tabs}
      chosen={tab}
      onChange={(tab) => void (tab && choose(tab))}
    />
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
      <Button
        variant="plain"
        className="min-h-11 px-3"
        aria-label="Later: Add to queue"
        disabled={!canAdd}
        onClick={() => void save(false)}
      >
        Later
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
