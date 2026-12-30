import type { Preset } from '@shared/facts/video/preset'
import { SAVED_LOW } from '@shared/ui/sign-in/held-back'
import { videoForPage } from '@shared/backend/video/video-for-page'
import type { KnownVideo } from '@shared/backend/video/readings'
import { estimateDownload } from '@shared/backend/video/estimate-size'

/** What a terminal and an AI app learn about a video before it is saved. */
export function videoFacts({ details, usedSession = false }: KnownVideo) {
  const { durationSeconds, qualities, hasPicture, heldBack } = videoForPage(details, usedSession)
  return {
    title: details.title,
    channel: details.channel ?? '',
    seconds: durationSeconds,
    hasPicture,
    note: heldBack ? SAVED_LOW : null,
    qualities: qualities.map(({ resolution }) => ({
      resolution,
      bytes: estimateDownload(details, { kind: 'resolution', resolution }),
    })),
  }
}
export type VideoFacts = ReturnType<typeof videoFacts>

/** People write the name of a preset as they remember it. */
export const presetNamed = (presets: readonly Preset[], wanted: string): Preset | undefined =>
  presets.find(({ name }) => name.trim().toLowerCase() === wanted.trim().toLowerCase())
