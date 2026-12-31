import { useId, type ReactNode } from 'react'
import { piecesOf } from '@shared/facts/text/description'
import {
  useVideoText,
  useVideoTextStore,
  WHAT_IS_SAID,
  WORDS_BELOW,
} from '@shared/ui/text/video-text-store'
import { closePanel } from '@/features/video/panel-parts'
import { Button } from '@/ui/button'
import { NativeSelect } from '@/ui/native-select'
import { Panel } from '@/ui/panel'
import { WaitingLine } from '@/ui/progress'
import { TextField } from '@/ui/text-field'
import { Marked } from './marked'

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

/** The words below a video, and what is said in it with the times beside it. */
function VideoText({ onBack, onClose, depth = 0 }: VideoTextProps) {
  const text = useVideoText()
  const { load, search, words, copy, save } = useVideoTextStore()
  const id = useId()
  if (!text) return null
  const { title, problem, languages, about, found, below, canTake, status } = text
  const field = text.hasText && (
    <TextField
      type="search"
      aria-label="Search the text"
      placeholder="Search the text"
      maxLength={200}
      // A long text below it would press it flat.
      className="shrink-0"
      value={words}
      onChange={({ target }) => search(target.value)}
    />
  )
  const said = (
    <>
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
    </>
  )
  return (
    <Panel
      title={title}
      label="Text of the video"
      depth={depth}
      onClose={onClose}
      {...(onBack && { onBack })}
      footer={
        text.hasText && (
          <>
            <p role="status" className="text-sm text-muted-foreground empty:hidden">
              {status}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!canTake} onClick={() => void copy()}>
                {text.copyLabel}
              </Button>
              <Button disabled={!canTake} onClick={() => void save()}>
                {text.saveLabel}
              </Button>
            </div>
          </>
        )
      }
    >
      {text.hasBelow && (
        <>
          {field}
          {below && <Below text={below} words={words} />}
          {text.isSaid && <Heading>{WHAT_IS_SAID}</Heading>}
        </>
      )}
      {text.isSaid && said}
      {!text.hasBelow && field}
      {found.length > 0 && (
        <ol aria-label="Text" className="space-y-3 leading-relaxed select-text">
          {found.map(({ seconds, time, parts, jump }) => (
            <li key={seconds} className="flex items-baseline gap-3">
              <span className="w-13 shrink-0 text-sm tabular-nums">
                {jump ? (
                  <button
                    type="button"
                    aria-label={`Watch from ${time}`}
                    onClick={jump}
                    className="rounded-sm font-semibold underline underline-offset-4 hover:text-muted-foreground"
                  >
                    {time}
                  </button>
                ) : (
                  <span className="text-muted-foreground">{time}</span>
                )}
              </span>
              <p className="min-w-0 flex-1 wrap-anywhere" dir="auto">
                <Marked parts={parts} />
              </p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="text-sm font-semibold text-muted-foreground">{children}</h3>
)

/** Each of its lines begins where its own script does. */
const Below = ({ text, words }: { text: string; words: string }) => (
  <section aria-label={WORDS_BELOW} className="space-y-1.5">
    <Heading>{WORDS_BELOW}</Heading>
    <p
      dir="auto"
      className="leading-relaxed wrap-anywhere whitespace-pre-wrap select-text [unicode-bidi:plaintext]"
    >
      {piecesOf(text, words).map(({ parts, link }, index) =>
        link ? (
          <Link key={index} address={link}>
            <Marked parts={parts} />
          </Link>
        ) : (
          <Marked key={index} parts={parts} />
        ),
      )}
    </p>
  </section>
)

/** Text like the rest, so that it can be selected. A press asks before it opens. */
function Link({ address, children }: { address: string; children: ReactNode }) {
  const openLink = useVideoTextStore((state) => state.openLink)
  return (
    <span
      role="link"
      tabIndex={0}
      onClick={() => getSelection()?.isCollapsed !== false && void openLink(address)}
      onKeyDown={({ key }) => key === 'Enter' && void openLink(address)}
      className="cursor-pointer rounded-sm underline underline-offset-4 hover:text-muted-foreground"
    >
      {children}
    </span>
  )
}
