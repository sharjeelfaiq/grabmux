import { expect, it } from 'vitest'
import { subtitleAt } from '@shared/ui/watch/subtitle-lines'

const LINES = [
  { from: 1, to: 3, text: 'Hello' },
  { from: 2, to: 4, text: 'and welcome' },
  { from: 10, to: 20, text: 'one two three four five six seven eight nine ten eleven twelve' },
]

it('shows what is said at that second, and nothing between', () => {
  const at = (seconds: number) => subtitleAt(LINES, seconds, 40)
  expect([0, 1, 2.5, 3, 4, 7].map(at)).toEqual([
    ...[null, 'Hello', 'Hello\nand welcome', 'and welcome', null, null],
  ])
})

it('shows a long text one piece after the other, and leaves no word out', () => {
  const pieces = [10, 12, 14, 16, 18, 19.9].map((seconds) => subtitleAt(LINES, seconds, 15)!)
  expect(pieces.every((piece) => piece.length <= 30)).toBe(true)
  expect([...new Set(pieces)].join(' ')).toBe(LINES[2]!.text)
})

it('has never more than two lines, also with three speakers', () => {
  const three = ['A', 'B', 'C'].map((text) => ({ from: 0, to: 5, text }))
  expect(subtitleAt(three, 1, 40)).toBe('B\nC')
})

it('cuts scripts without spaces, whose letters are wide', () => {
  const text = '海が見えるとても長い一つの文がここにあります'
  const lines = [{ from: 0, to: 10, text }]
  const pieces = [0, 2, 4, 6, 8, 9.9].map((seconds) => subtitleAt(lines, seconds, 12)!)
  expect([...new Set(pieces)].join('')).toBe(text)
  expect(Math.max(...pieces.map((piece) => piece.length))).toBeLessThanOrEqual(12)
})

it('fills two lines before it cuts, and leaves no single word for the end', () => {
  const said = (text: string) =>
    [0, 1, 2, 3].map((from) => subtitleAt([{ from: 0, to: 4, text }], from, 33))
  const short = 'The river has been slower since they built the bridge.'
  expect(new Set(said(short))).toEqual(new Set([short]))
  const pieces = [...new Set(said(`${short} Nobody knows why.`))].map((piece) => piece!.length)
  expect(pieces).toHaveLength(2)
  expect(Math.abs(pieces[0]! - pieces[1]!)).toBeLessThan(15)
})

it('keeps a very long word in one piece', () => {
  const text = 'See https://example.com/a/very/long/address/that/does/not/fit for more about it'
  const pieces = [0, 1, 2, 3].map((from) => subtitleAt([{ from: 0, to: 4, text }], from, 20)!)
  expect([...new Set(pieces)].join(' ')).toBe(text)
})
