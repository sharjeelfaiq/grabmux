import { useEffect, useState } from 'react'
import type { AiActivity as Activity, AiDeed } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { useAppStore } from '@shared/ui/app/app-store'
import { dateInSentence } from '@shared/ui/common/date-text'
import { Button } from '@/ui/button'
import { Row } from '../../ui/rows/line'

const DID: Record<AiDeed['did'], (about: string) => string> = {
  search: (words) => `Searched YouTube for "${words}"`,
  list: (name) => `Listed the videos of "${name}"`,
  read: (title) => `Read the details of "${title}"`,
  text: (title) => `Read the text of "${title}"`,
  save: (title) => `Began to save "${title}"`,
  stop: (title) => `Stopped saving "${title}"`,
  find: (words) => `Searched your saved videos for "${words}"`,
  look: (title) => `Looked at a picture of "${title}"`,
}
const LOOK_EVERY_MS = 2000

/** What AI apps did last, and one press that ends all of it. */
export function AiActivity() {
  const { setAiApps } = useAppStore()
  const [activity, setActivity] = useState<Activity | null>(null)
  useEffect(() => {
    const look = () => void grabmux.getAiActivity().then(setActivity, () => undefined)
    look()
    const timer = setInterval(look, LOOK_EVERY_MS)
    return () => clearInterval(timer)
  }, [])
  if (!activity) return null
  const { connectedAt, deeds, saving } = activity
  const stop = async () => {
    // First, so that none of them begins something new.
    await setAiApps({ aiApps: false, aiSavedVideos: false })
    await grabmux.stopAiSaves()
  }
  return (
    <Row
      name="What AI apps did last"
      note="Stopping also takes both permissions back. A video that they are saving is not finished then."
      control={<Button onClick={() => void stop()}>Stop all AI apps</Button>}
    >
      <p role="status" className="tabular-nums">
        {connectedAt === null
          ? 'No AI app has connected yet.'
          : `An AI app connected last ${dateInSentence(connectedAt)}.`}
        {saving > 0 && ` ${countVideos(saving)} ${saving === 1 ? 'is' : 'are'} being saved now.`}
      </p>
      {deeds.length > 0 && (
        <ol className="max-h-60 space-y-1 overflow-y-auto text-sm" tabIndex={0} aria-label="Last">
          {deeds.map(({ at, did, about }) => (
            <li key={`${at} ${did} ${about}`} className="flex justify-between gap-6">
              <span className="min-w-0 wrap-anywhere">{DID[did](about)}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {dateInSentence(at)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Row>
  )
}
