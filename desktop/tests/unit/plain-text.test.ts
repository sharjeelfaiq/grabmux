import { expect, it } from 'vitest'
import { plainText } from '@shared/backend/video/plain-text'

const srt = (...lines: string[]) =>
  lines
    .map((words, i) => `${i + 1}\n00:00:0${i},000 --> 00:00:0${i + 1},000\n${words}\n`)
    .join('\n')

it('keeps only the words', () => {
  const text = srt(
    '<i>Hello</i> &amp; welcome',
    '{\\an8}<font color="#fff">to</font>  the kites\nof Wales',
  )
  expect(plainText(text, false)).toBe('Hello & welcome\nto the kites\nof Wales\n')
  expect(plainText(text.replaceAll('\n', '\r\n'), false)).toBe(plainText(text, false))
})

it('removes the lines that automatic captions show again', () => {
  const rolling = srt(
    ...[' \nred kites', 'red kites', 'red kites\ncame back to', 'came back to'],
    'came back to\nthe valley',
  )
  expect(plainText(rolling, true)).toBe('red kites\ncame back to\nthe valley\n')
})

it('keeps what a person says twice', () => {
  expect(plainText(srt('No.', 'No.', 'Yes.'), false)).toBe('No.\nNo.\nYes.\n')
})

it('has nothing to save without words', () => {
  expect(plainText(srt(' ', '<b></b>'), true)).toBe('')
  expect(plainText('This is not a list of subtitles.', false)).toBe('')
})
