import type { ReactNode } from 'react'
import { countVideos } from '@shared/count-videos'
import { findPreset, usualName } from '@shared/preset'
import type { SeveralLinks as Links } from '@shared/video-link'
import { PresetBar } from '@/components/preset-bar'
import { Button } from '@/components/ui/button'
import { Tick } from '@/components/ui/tick'
import { useAppStore } from '@shared/ui/app-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { useVideoStore } from '@shared/ui/video-store'
import { useLinksToAdd } from '@shared/ui/saved-before'

/** What was found in a pasted list, before anything is added to the queue. */
export function SeveralLinks({ found: { links, refused, leftOut } }: { found: Links }) {
  const { text, isLeftOut, leaveOut } = useLinksToAdd(links)
  const choices = useVideoStore()
  return (
    <section aria-label="Pasted links" className="space-y-5">
      {links.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-[19px] font-semibold">{countVideos(links.length)} for the queue</h2>
          <PresetBar choices={choices} isGeneral />
          <UsualQuality
            preset={choices.preset}
            note="Each title appears when it is the video's turn."
          />
          <LinkList label="Videos to add">
            {links.map((link) => (
              <li key={link} className="py-2 wrap-anywhere">
                {link}
              </li>
            ))}
          </LinkList>
          {text && (
            <label className="flex cursor-pointer items-center gap-3 py-1">
              <Tick checked={isLeftOut} onChange={leaveOut} />
              {text}
            </label>
          )}
          {leftOut > 0 && (
            <p role="alert" className="text-destructive">
              Only the first {links.length} can be added together. Paste the other {leftOut} after
              that.
            </p>
          )}
        </div>
      ) : (
        <h2 className="text-[19px] font-semibold">None of these links can be used</h2>
      )}
      {refused.length > 0 && (
        <div className="space-y-2">
          {links.length > 0 && <h2 className="font-semibold">Left out</h2>}
          <LinkList label="Links that cannot be used">
            {refused.map(({ text, message }, index) => (
              <li key={index} className="py-2">
                <p className="truncate">{text}</p>
                <p className="text-destructive">{message}</p>
              </li>
            ))}
          </LinkList>
        </div>
      )}
    </section>
  )
}

/** How videos are saved that go to the queue without being read first. */
export function UsualQuality({ note, preset }: { note?: string; preset?: string | null }) {
  const settings = useAppStore((state) => state.settings)
  if (!settings) return null
  const chosen = findPreset(settings, preset)
  return (
    <p className="max-w-[62ch]">
      {chosen ? 'Saved with this preset: ' : 'Saved with your defaults from Settings: '}
      {usualName(settings, chosen)}. {note}
    </p>
  )
}

function LinkList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="divide-y divide-border border-y border-border">
      {children}
    </ul>
  )
}

export function AddLinksButton({
  links: found,
  preset,
}: {
  links: string[]
  preset?: string | null
}) {
  const { links } = useLinksToAdd(found)
  const addLinks = useQueueStore((state) => state.addLinks)
  return (
    <Button
      variant="default"
      size="large"
      disabled={links.length === 0}
      onClick={() => void addLinks(links, preset)}
    >
      Add {countVideos(links.length)} to queue
    </Button>
  )
}
