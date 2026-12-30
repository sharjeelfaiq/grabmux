import { z } from 'zod'
import { formatDuration } from '@shared/common/format-duration'

/** What viewers mark in videos of YouTube, with the names that SponsorBlock uses. */
export const sponsorKindSchema = z.enum([
  ...['sponsor', 'selfpromo', 'interaction', 'intro', 'outro'],
  ...['preview', 'hook', 'filler', 'music_offtopic'],
] as const)
type SponsorKind = z.infer<typeof sponsorKindSchema>

export const SPONSOR_NAMES: Record<SponsorKind, string> = {
  sponsor: 'Sponsor',
  selfpromo: 'Own advertising',
  interaction: 'Requests to subscribe',
  intro: 'Beginning',
  outro: 'End',
  preview: 'Preview or summary',
  hook: 'Greeting',
  filler: 'Jokes and asides',
  music_offtopic: 'Talking in a music video',
}

/** Such a part, in seconds from the beginning of the video. */
export const sponsorPartSchema = z.object({
  kind: sponsorKindSchema,
  start: z.number().min(0),
  end: z.number().min(0),
})
export type SponsorPart = z.infer<typeof sponsorPartSchema>

/** What Grabmux does with them. */
export const sponsorWishSchema = z.enum(['off', 'mark', 'remove'])
export type SponsorWish = z.infer<typeof sponsorWishSchema>

/** Nobody is asked about a video until the user wants it. */
export const USUAL_SPONSORS: {
  sponsorParts: SponsorWish
  sponsorKinds: SponsorKind[]
  sponsorNoticeRead: boolean
} = {
  sponsorParts: 'off',
  sponsorKinds: ['sponsor', 'selfpromo', 'interaction'],
  sponsorNoticeRead: false,
}

/** Two of them can be about the same place. */
export function joinParts(parts: readonly SponsorPart[]): { start: number; end: number }[] {
  const joined: { start: number; end: number }[] = []
  for (const { start, end } of [...parts].sort((a, b) => a.start - b.start)) {
    const last = joined.at(-1)
    // Nobody wants a moment between two parts that are left out.
    if (last && start - last.end < 1) last.end = Math.max(last.end, end)
    else joined.push({ start, end })
  }
  return joined
}

/** How many there are, how long and of what kind: 2 parts, 1:20 in all (sponsor, end). */
export function describeParts(parts: readonly SponsorPart[]): string {
  const joined = joinParts(parts)
  const seconds = joined.reduce((sum, { start, end }) => sum + end - start, 0)
  const names = new Set(parts.map(({ kind }) => SPONSOR_NAMES[kind].toLowerCase()))
  const count = joined.length === 1 ? '1 part' : `${joined.length} parts`
  const length = formatDuration(Math.max(1, Math.round(seconds)))
  return `${count}, ${length}${joined.length === 1 ? '' : ' in all'} (${[...names].join(', ')})`
}
