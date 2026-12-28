import { Fragment, useId } from 'react'
import { useVideoText, useVideoTextStore } from '@shared/ui/text/video-text-store'
import { closePanel } from '@/components/panel-parts'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { WaitingLine } from '@/components/ui/progress'
import { TextField } from '@/components/ui/text-field'

/** The text of a saved video, above the page or the player. */
export function SavedText() {
  const isOpen = useVideoTextStore(({ shown }) => shown?.item !== undefined)
  const close = useVideoTextStore((state) => state.close)
  return isOpen && <VideoText onClose={close} />
}

/** The text of a pasted link. Going back leads to the video. */
export function TextStep() {
  const close = useVideoTextStore((state) => state.close)
  return <VideoText onBack={close} onClose={closePanel} depth={1} />
}

interface VideoTextProps {
  onBack?: () => void
  onClose: () => void
  depth?: number
}

/** What is said in a video, with the times beside it. */
function VideoText({ onBack, onClose, depth = 0 }: VideoTextProps) {
  const text = useVideoText()
  const { load, search, words, copy, save } = useVideoTextStore()
  const id = useId()
  if (!text) return null
  const { title, problem, languages, about, found, status, jump } = text
  const leave = { onClose, ...(onBack && { onBack }) }
  return (
    <Panel
      label="Text of the video"
      depth={depth}
      {...leave}
      footer={
        text.hasText && (
          <>
            <p role="status" className="text-sm text-muted-foreground empty:hidden">
              {status}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={found.length === 0} onClick={() => void copy()}>
                {text.copyLabel}
              </Button>
              <Button disabled={found.length === 0} onClick={() => void save()}>
                {text.saveLabel}
              </Button>
            </div>
          </>
        )
      }
    >
      <PanelTitle title={title} {...leave} />
      {languages.length > 1 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <label htmlFor={id}>Language</label>
          <NativeSelect
            id={id}
            value={text.language}
            onChange={({ target }) => void load(target.value)}
          >
            {languages.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      {text.isLoading && (
        <>
          <WaitingLine />
          <p role="status" className="text-muted-foreground">
            Loading the text
          </p>
        </>
      )}
      {problem && (
        <div className="space-y-3">
          <p role="alert">{problem.message}</p>
          {problem.canRetry && <Button onClick={() => void load()}>Try again</Button>}
        </div>
      )}
      {about && <p className="text-sm text-muted-foreground">{about}</p>}
      {text.hasText && (
        <>
          <TextField
            type="search"
            aria-label="Search the text"
            placeholder="Search the text"
            maxLength={200}
            value={words}
            onChange={({ target }) => search(target.value)}
          />
          <ol aria-label="Text" className="space-y-3 leading-relaxed select-text">
            {found.map(({ seconds, time, parts }) => (
              <li key={seconds} className="flex items-baseline gap-3">
                <span className="w-13 shrink-0 text-sm tabular-nums">
                  {jump ? (
                    <button
                      type="button"
                      aria-label={`Watch from ${time}`}
                      onClick={() => jump(seconds)}
                      className="rounded-sm font-semibold underline underline-offset-4 hover:text-muted-foreground"
                    >
                      {time}
                    </button>
                  ) : (
                    <span className="text-muted-foreground">{time}</span>
                  )}
                </span>
                <p className="min-w-0 flex-1 wrap-anywhere" dir="auto">
                  {parts.map((part, index) => (
                    <Fragment key={index}>
                      {index % 2 ? (
                        <mark className="bg-muted font-bold text-foreground">{part}</mark>
                      ) : (
                        part
                      )}
                    </Fragment>
                  ))}
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </Panel>
  )
}
