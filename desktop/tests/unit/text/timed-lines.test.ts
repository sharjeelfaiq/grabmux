import { expect, it } from 'vitest'
import { timedLines } from '@shared/backend/text/timed-lines'

const said = (file: string, isAutomatic = false) =>
  timedLines(file, isAutomatic).map(({ from, to, text }) => [from, to, text])

it('reads SRT without its colours and places', () => {
  const file = [
    '\uFEFF1\r\n00:00:01,500 --> 00:00:03,000\r\n{\\an8}<font color="#ff0">Hello</font> &amp; welcome\r\n',
    '2\r\n01:02:03,040 --> 01:02:04,000 X1:10 X2:20\r\nTwo\r\nlines\r\n',
  ].join('\r\n')
  expect(said(file)).toEqual([
    [1.5, 3, 'Hello & welcome'],
    [3723.04, 3724, 'Two\nlines'],
  ])
})

it('reads VTT, also without hours, and leaves out what is not said', () => {
  const file =
    'WEBVTT\nKind: captions\n\nNOTE by hand\n\nSTYLE\n::cue { color: red }\n\n' +
    'one\n00:01.000 --> 00:02.500 align:start position:0%\n<v Ann><b>Good</b> morning</v>\n'
  expect(said(file)).toEqual([[1, 2.5, 'Good morning']])
})

it('reads ASS in the order of time, and draws no pictures', () => {
  const line = (from: string, to: string, text: string) =>
    `Dialogue: 0,${from},${to},Default,,0,0,0,,${text}`
  const file = [
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    line('0:00:05.00', '0:00:06.00', 'Later, with a comma'),
    line('0:00:01.00', '0:00:02.50', '{\\pos(10,20)\\c&H00FF&}First\\Nand second'),
    line('0:00:02.00', '0:00:03.00', '{\\p1}m 0 0 l 100 0{\\p0}'),
    'Comment: 0,0:00:07.00,0:00:08.00,Default,,0,0,0,,Not said',
  ].join('\n')
  expect(said(file)).toEqual([
    [1, 2.5, 'First\nand second'],
    [5, 6, 'Later, with a comma'],
  ])
})

it('says the rolling lines of automatic captions once', () => {
  const block = (from: number, to: number, text: string) =>
    `00:00:0${from}.000 --> 00:00:0${to}.000\n${text}\n`
  const file = `WEBVTT\n\n${[
    block(1, 2, ' \nred kites'),
    block(2, 3, 'red kites'),
    block(3, 4, 'red kites\ncame back'),
    block(4, 5, 'came back'),
  ].join('\n')}`
  expect(said(file, true)).toEqual([
    [1, 3, 'red kites'],
    [3, 5, 'came back'],
  ])
})

it('keeps the letters of every script', () => {
  const block = (from: number, text: string) =>
    `${from}\n00:00:0${from},000 --> 00:00:0${from + 1},000\n${text}\n`
  const words = ['یہاں سے پورا ساحل نظر آتا ہے۔', 'مرحبا', 'यहाँ से पूरा तट', '海が見える']
  const file = words.map((text, at) => block(at + 1, text)).join('\n')
  expect(timedLines(file, false).map(({ text }) => text)).toEqual(words)
})

it('takes what is good of a damaged file', () => {
  expect(said('This is not a list of subtitles.')).toEqual([])
  expect(said('\0\0\x01\xff')).toEqual([])
  const file =
    '1\n00:00:03,000 --> 00:00:01,000\nBackwards\n\n2\n00:00:xx --> 1\nNo time\n\n' +
    '3\n00:00:04,000 --> 00:00:05,000\nGood\n\n4\n00:00:06,000 --> '
  expect(said(file)).toEqual([[4, 5, 'Good']])
})

it('knows an empty line that has spaces in it', () => {
  const file = '1\n00:00:01,000 --> 00:00:02,000\nOne\n \n2\n00:00:02,000 --> 00:00:03,000\nTwo\n\n'
  expect(said(file)).toEqual([
    [1, 2, 'One'],
    [2, 3, 'Two'],
  ])
})

it('is done with a very large file in a moment', () => {
  const line = '1\n00:00:01,000 --> 00:00:02,000\nwords\n\n'
  const start = Date.now()
  expect(timedLines(line.repeat(100_000), false).length).toBeLessThanOrEqual(40_001)
  timedLines('<'.repeat(4_000_000), false)
  timedLines(`Dialogue: ${','.repeat(4_000_000)}\nDialogue: `, false)
  timedLines(`1\n00:00:01,000 --> 00:00:02,000\n${'<'.repeat(4_000_000)}`, false)
  expect(Date.now() - start).toBeLessThan(5000)
})
