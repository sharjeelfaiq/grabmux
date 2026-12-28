import { expect, it, vi } from 'vitest'
import type { Fetch } from '@shared/backend/engines/releases'
import { SponsorBlock } from '@shared/backend/parts/sponsor-block'
import { chaptersIn, inFile, inVideo } from '@shared/backend/parts/cuts'
import { cutSrt } from '@shared/backend/parts/cut-subtitles'
import { withMarks } from '@shared/backend/parts/sponsor-parts'
import { qualityName, withOwnPieces } from '@shared/facts/video/quality'
import { describeParts, joinParts, USUAL_SPONSORS } from '@shared/facts/parts/sponsors'

const ID = 'dQw4w9WgXcQ'
const wanted = { ...USUAL_SPONSORS, sponsorParts: 'remove' as const }
const segment = (category: string, from: number, to: number, change = {}) => ({
  ...{ category, segment: [from, to], videoDuration: 100, actionType: 'skip', UUID: 'x' },
  ...change,
})
const answer = (segments: unknown[], status = 200) =>
  vi.fn<Fetch>(() =>
    Promise.resolve(
      new Response(
        JSON.stringify([
          { videoID: 'another_one', segments: [segment('sponsor', 1, 99)] },
          { videoID: ID, segments },
        ]),
        { status },
      ),
    ),
  )
const find = (fetch: Fetch, settings = wanted, id = ID) =>
  new SponsorBlock({ fetch }).find(settings, { id, durationSeconds: 100 })

it('sends only four characters of a code, and uses only what is about this video', async () => {
  const fetch = answer([segment('sponsor', 40, 50), segment('interaction', 0.4, 5)])
  const block = new SponsorBlock({ fetch })
  const video = { id: ID, durationSeconds: 100 }
  const reply = {
    status: 'found',
    parts: [
      { kind: 'interaction', start: 0, end: 5 },
      { kind: 'sponsor', start: 40, end: 50 },
    ],
  }
  expect(await block.find(wanted, video)).toEqual(reply)
  const [address, how] = fetch.mock.calls[0]!
  const url = new URL(address)
  expect(url.origin + url.pathname).toBe('https://sponsor.ajay.app/api/skipSegments/5f6b')
  expect(address).not.toContain(ID)
  expect(how).toMatchObject({ credentials: 'omit', redirect: 'error' })
  // The service is asked for all kinds, so another choice needs no new question.
  const only = { ...wanted, sponsorKinds: ['sponsor' as const] }
  expect(await block.find(only, video)).toEqual({ ...reply, parts: [reply.parts[1]] })
  expect(fetch).toHaveBeenCalledOnce()
})

it('asks nobody while the user does not want it, or for another site', async () => {
  const fetch = answer([])
  expect(await find(fetch, USUAL_SPONSORS as never)).toEqual({ status: 'off' })
  expect(await find(fetch, wanted, 'vimeo:1')).toEqual({ status: 'off' })
  expect(fetch).not.toHaveBeenCalled()
})

it.each([
  ['an unknown kind', segment('chapter', 10, 20)],
  ['a video that was much longer', segment('sponsor', 10, 20, { videoDuration: 110 })],
  [
    'a short part of a video that was a little longer',
    segment('sponsor', 10, 20, { videoDuration: 102 }),
  ],
  ['a part after the end', segment('sponsor', 120, 130)],
  ['a part without a length', segment('sponsor', 20, 20)],
  ['something else', { category: 'sponsor' }],
])('ignores %s', async (_, one) => {
  expect(await find(answer([one]))).toEqual({ status: 'found', parts: [] })
})

it('knows no parts when the service says so, and tells it apart from no answer', async () => {
  expect(await find(answer([], 404))).toEqual({ status: 'found', parts: [] })
  expect(await find(answer([], 500))).toEqual({ status: 'unreachable' })
  expect(await find(() => Promise.reject(new Error('offline')))).toEqual({ status: 'unreachable' })
  const strange = () => Promise.resolve(new Response('<html>'))
  expect(await find(strange)).toEqual({ status: 'unreachable' })
})

it('says how many parts there are, and counts those at the same place once', () => {
  const parts = [
    { kind: 'sponsor', start: 10, end: 60 },
    { kind: 'selfpromo', start: 50, end: 80 },
    { kind: 'sponsor', start: 90, end: 100 },
  ] as const
  expect(joinParts(parts)).toEqual([
    { start: 10, end: 80 },
    { start: 90, end: 100 },
  ])
  expect(describeParts(parts)).toBe('2 parts, 1:20 in all (sponsor, own advertising)')
  expect(describeParts([parts[0]])).toBe('1 part, 0:50 (sponsor)')
})

it('puts the marks between the chapters', () => {
  const part = (start: number, end: number) => ({ kind: 'sponsor', start, end }) as const
  const facts = { title: 'A film', durationSeconds: 100 }
  const names = (all: ReturnType<typeof withMarks>) =>
    all.map(({ title, startSeconds, endSeconds }) => `${title} ${startSeconds}-${endSeconds}`)
  const mark = '[SponsorBlock] Sponsor'
  expect(names(withMarks([], [part(20, 30)], facts))).toEqual([
    'A film 0-20',
    `${mark} 20-30`,
    'A film 30-100',
  ])
  const chapters = [
    { title: 'One', startSeconds: 0, endSeconds: 50 },
    { title: 'Two', startSeconds: 50, endSeconds: 100 },
  ]
  // The second part begins inside the first one, and the third one ends with the video.
  const parts = [part(40, 60), part(55, 70), part(99.5, 100), part(0, 5)]
  parts.sort((a, b) => a.start - b.start)
  expect(names(withMarks(chapters, parts, facts))).toEqual([
    `${mark} 0-5`,
    'One 5-40',
    `${mark} 40-60`,
    `${mark} 60-70`,
    'Two 70-99.5',
  ])
})

const cuts = [
  { from: 0, to: 10 },
  { from: 20, to: Infinity },
]

it('finds places of the video in a file without some of its parts, and back', () => {
  expect(inFile(cuts, { from: 5, to: 25 })).toEqual([
    { from: 5, to: 10 },
    { from: 10, to: 15 },
  ])
  expect(inFile(cuts, { from: 12, to: 18 })).toEqual([])
  expect(inVideo(cuts, { from: 5, to: 15 })).toEqual([
    { from: 5, to: 10 },
    { from: 20, to: 25 },
  ])
  const chapters = [
    { title: 'One', startSeconds: 0, endSeconds: 12 },
    { title: 'Gone', startSeconds: 12, endSeconds: 20.5 },
    { title: 'Two', startSeconds: 20.5, endSeconds: 40 },
  ]
  expect(chaptersIn(chapters, cuts)).toEqual([
    { title: 'One', startSeconds: 0, endSeconds: 10 },
    { title: 'Two', startSeconds: 10.5, endSeconds: 30 },
  ])
})

it('moves the subtitles behind a part that is left out', () => {
  const line = (from: string, to: string, text: string) =>
    `1\n00:00:${from} --> 00:00:${to}\n${text}`
  const text = [
    line('08,000', '21,000', 'Across it'),
    line('12,000', '14,000', 'Inside it'),
    line('30,000', '31,500', 'After it'),
  ].join('\n\n')
  expect(cutSrt(text, cuts)).toBe(
    '1\n00:00:08,000 --> 00:00:11,000\nAcross it\n\n2\n00:00:20,000 --> 00:00:21,500\nAfter it\n',
  )
})

it('keeps the wish for one video when its quality changes', () => {
  const own = { kind: 'best', keepsSponsors: true } as const
  expect(withOwnPieces({ kind: 'compatible' }, own)).toEqual({
    kind: 'compatible',
    keepsSponsors: true,
  })
  expect(withOwnPieces(own, { kind: 'compatible' } as never)).toEqual({ kind: 'best' })
  expect(qualityName(own)).toBe('Best quality')
})
