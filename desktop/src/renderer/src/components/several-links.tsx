import type { ReactNode } from 'react'
import { countVideos } from '@shared/common/count-videos'
import { findPreset, usualName } from '@shared/facts/video/preset'
import type { SeveralLinks as Links } from '@shared/facts/sites/video-link'
import { PresetBar } from '@/components/preset-bar'
import { Button } from '@/components/ui/button'
import { Tick } from '@/components/ui/tick'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { firstOf, useLinksToAdd } from '@shared/ui/sites/links-to-add'

/** What was found in a pasted list or a file, before anything is added to the queue. */
export function SeveralLinks({ found }: { found: Links }) {
  const { links, heading, facts, group, text, isLeftOut, leaveOut, tooMany } = useLinksToAdd(found)
  const choices = useVideoStore()
  const shown = firstOf(links)
  const refused = firstOf(found.refused)
  return (
    <section aria-label={found.file ? 'Links of the file' : 'Pasted links'} className="space-y-5">
      {facts && <p role="status">{facts}</p>}
      {found.links.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-[19px] font-semibold">{heading}</h2>
          {links.length > 0 && (
            <>
              <PresetBar choices={choices} isGeneral />
              <UsualQuality
                preset={choices.preset}
                note="Each title appears when it is the video's turn."
              />
              {group && <p className="text-sm text-muted-foreground wrap-anywhere">{group}</p>}
              <LinkList label="Videos to add">
                {shown.lines.map((link) => (
                  <li key={link} className="py-2 wrap-anywhere">
                    {link}
                  </li>
                ))}
              </LinkList>
              {shown.more && <p className="text-muted-foreground">{shown.more}</p>}
            </>
          )}
          {text && (
            <label className="flex cursor-pointer items-center gap-3 py-1">
              <Tick checked={isLeftOut} onChange={leaveOut} />
              {text}
            </label>
          )}
          {tooMany && (
            <p role="alert" className="text-destructive">
              {tooMany}
            </p>
          )}
        </div>
      ) : (
        <h2 className="text-[19px] font-semibold">None of these links can be used</h2>
      )}
      {found.refused.length > 0 && (
        <div className="space-y-2">
          {found.links.length > 0 && <h2 className="font-semibold">Left out</h2>}
          <LinkList label="Links that cannot be used">
            {refused.lines.map(({ text, message }, index) => (
              <li key={index} className="py-2">
                <p className="truncate">{text}</p>
                <p className="text-destructive">{message}</p>
              </li>
            ))}
          </LinkList>
          {refused.more && <p className="text-muted-foreground">{refused.more}</p>}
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
    <ul aria-label={label} className="divide-y divide-border">
      {children}
    </ul>
  )
}

export function AddLinksButton({
  found,
  preset,
}: {
  found: Pick<Links, 'links' | 'file'>
  preset?: string | null
}) {
  const { links } = useLinksToAdd(found)
  const addLinks = useQueueStore((state) => state.addLinks)
  return (
    <Button
      variant="default"
      size="large"
      disabled={links.length === 0}
      onClick={() => void addLinks(links, preset, found.file?.name)}
    >
      Add {countVideos(links.length)} to queue
    </Button>
  )
}
