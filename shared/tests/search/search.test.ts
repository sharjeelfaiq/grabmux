import { expect, it } from 'vitest'
import { wordsIn } from '@shared/facts/search/search'

it.each([
  ['big buck bunny', 'big buck bunny'],
  ['  apollo 11:\n the landing ', 'apollo 11: the landing'],
  ['\u0686\u0627\u0646\u062f', '\u0686\u0627\u0646\u062f'],
  ['--exec=calc.exe', '--exec=calc.exe'],
])('searches for the words "%s"', (text, words) => expect(wordsIn(text)).toBe(words))

it.each([
  '',
  '   ',
  'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
  'https://www.youtube.com/watch?v=broken',
  'https://www.youtube.com/@NASA',
  'https://example.com/video',
  'http://localhost/video',
  'javascript:alert(1)',
  'www.',
  'a'.repeat(201),
])('does not search for "%s"', (text) => expect(wordsIn(text)).toBeUndefined())
