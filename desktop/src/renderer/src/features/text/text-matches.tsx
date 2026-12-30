import { useState, type ReactNode } from 'react'
import { IN_THE_TEXT, useTextMatches } from '@shared/ui/text/text-search'
import { SavedPicture } from '@/ui/picture'
import { SMALL_PICTURE } from '@/ui/rows/video-parts'
import { Marked } from './marked'
import { Title } from '@/ui/title'

/** So many videos are shown at first. */
const SHOWN = 4

/** Where the words of the field are said in the saved videos. */
export function TextMatches({ onDone }: { onDone: () => void }) {
  const [isLong, setIsLong] = useState(false)
  const matches = useTextMatches()
  if (matches.length === 0) return null
  const others = isLong ? 0 : matches.length - SHOWN
  const run = (action: () => void) => () => {
    onDone()
    action()
  }
  return (
    <section
      role="group"
      aria-label={IN_THE_TEXT}
      className="border-t border-border pt-2 first:border-0"
    >
      <h2 className="px-2 pb-1 text-sm font-semibold text-muted-foreground">{IN_THE_TEXT}</h2>
      <ul role="none">
        {matches
          .slice(0, isLong ? undefined : SHOWN)
          .map(({ item, note, places, more, showAll }) => (
            <li
              key={item.id}
              role="group"
              aria-label={item.title}
              className="flex gap-3 px-2 py-1.5"
            >
              <SavedPicture videoId={item.videoId} className={`mt-1 self-start ${SMALL_PICTURE}`} />
              <div className="min-w-0 flex-1 leading-snug">
                <Title as="h3" className="truncate font-semibold">
                  {item.title}
                </Title>
                {note && <p className="text-sm text-muted-foreground">{note}</p>}
                <div className="-mx-2">
                  <ul role="none">
                    {places.map(({ seconds, time, label, parts, open }) => (
                      <li key={seconds} role="none">
                        <button
                          type="button"
                          role="menuitem"
                          aria-label={label}
                          onClick={run(open)}
                          className="flex min-h-9 w-full items-baseline gap-3 rounded-md px-2 py-1.5 text-left hover:bg-muted"
                        >
                          <span className="w-12 shrink-0 text-sm font-semibold tabular-nums underline underline-offset-4">
                            {time}
                          </span>
                          <span className="line-clamp-3 min-w-0 flex-1 wrap-anywhere" dir="auto">
                            <Marked parts={parts} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {more && <More onClick={run(showAll)}>{more}</More>}
                </div>
              </div>
            </li>
          ))}
      </ul>
      {others > 0 && (
        <More onClick={() => setIsLong(true)}>
          Show {others} more {others === 1 ? 'video' : 'videos'}
        </More>
      )}
    </section>
  )
}

const More = (props: { onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    role="menuitem"
    className="min-h-9 rounded-md px-2 text-sm font-semibold underline underline-offset-4 hover:text-muted-foreground"
    {...props}
  />
)
