import { expect, it } from 'vitest'
import type { Video } from '@shared/api'
import { linkOffer, usualPieces } from '@shared/ui/sites/link-offer'
import type { Piece } from '@shared/ui/parts/part-choices'

const LINK = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
const video = { id: 'aqz-KE-bpKQ', durationSeconds: 100 } as Video
const clip = { ...video, clip: { start: 29, end: 39.7 } }

const offer = (link: string, about: Video, pieces: Piece[]) => {
  let chosen: Piece[] | undefined
  const found = linkOffer(link, about, { pieces, choosePieces: (next) => (chosen = next) })
  found?.choose()
  return found && { text: found.text, action: found.action, chosen }
}

it('offers the start time of the link, and the whole video after that', () => {
  const pieces = [{ start: '1:05', end: '' }]
  const text = 'This link starts at 1:05.'
  expect(offer(`${LINK}&t=65`, video, [])).toEqual({
    ...{ text, action: 'Save from 1:05', chosen: pieces },
  })
  expect(offer(`${LINK}&t=65`, video, pieces)).toEqual({
    ...{ text, action: 'Save the whole video', chosen: [] },
  })
})

it('offers nothing without a time, or for one after the end', () => {
  expect(offer(LINK, video, [])).toBeNull()
  expect(offer(`${LINK}&t=100`, video, [])).toBeNull()
  expect(offer(`${LINK}&t=100`, { ...video, durationSeconds: null }, [])).not.toBeNull()
})

it('begins with the clip, and offers the whole video', () => {
  const pieces = usualPieces(clip)
  const text = 'This link is a clip, 0:29 to 0:39.7.'
  expect(usualPieces(video)).toEqual([])
  expect(offer('', clip, pieces)).toEqual({ text, action: 'Save the whole video', chosen: [] })
  expect(offer('', clip, [])).toEqual({ text, action: 'Save only the clip', chosen: pieces })
})
