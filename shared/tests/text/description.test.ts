import { expect, it } from 'vitest'
import {
  hasWords,
  MOST_OF_DESCRIPTION,
  piecesOf,
  safeAddress,
  saysMore,
  tidyDescription,
} from '../../src/facts/text/description'

it('keeps the words as they stand, with their lines, and at most so many of them', () => {
  expect(tidyDescription('One\r\n\r\nTwo\rThree\u2028Four\n')).toBe('One\n\nTwo\nThree\nFour')
  expect(tidyDescription('\u0000 A\u001b[31mB\u009b \tC')).toBe('A[31mB \tC')
  expect(tidyDescription(' \n\t')).toBe('')
  const long = tidyDescription('kites '.repeat(5000))
  expect(long.length).toBeLessThanOrEqual(MOST_OF_DESCRIPTION)
  expect(long.length).toBeGreaterThan(MOST_OF_DESCRIPTION - 10)
  // No half of a letter is left at the end.
  const last = tidyDescription('a' + '\u{1fa81}'.repeat(MOST_OF_DESCRIPTION)).slice(-2)
  expect(last).toBe('\u{1fa81}')
})

it('knows when the words say no more than the title', () => {
  for (const same of ['', 'Red kites #wind', ' red  KITES\n#wind ']) {
    expect([same, saysMore(same, 'Red kites #wind')]).toEqual([same, false])
  }
  expect(saysMore('Red kites #wind #wales', 'Red kites #wind')).toBe(true)
  expect(saysMore('#kites #wind', 'Video by Kite Club')).toBe(true)
})

it('finds words across the end of a line, and in every script', () => {
  expect(hasWords('Two cups of flour\nand the yeast', '"flour and"')).toBe(true)
  expect(hasWords('آٹا اور خمیر\nپانی', 'خمیر پانی')).toBe(true)
  expect(hasWords('दो कप आटा 🍞', 'आटा')).toBe(true)
  expect(hasWords('دو كأسان من الدقيق', 'سكر')).toBe(false)
  expect(hasWords('Two cups', '')).toBe(true)
  expect(hasWords('', '')).toBe(false)
})

it('takes links out of the text without changing a letter of it', () => {
  const text =
    'Recipe (https://example.org/a_(b)?q=1), more: HTTP://Example.com/x.\nWrite to me@example.org'
  const pieces = piecesOf(text, 'more')
  expect(pieces.map(({ parts }) => parts.join('')).join('')).toBe(text)
  expect(pieces.flatMap(({ link }) => link ?? [])).toEqual([
    'https://example.org/a_(b)?q=1',
    'http://example.com/x',
  ])
  expect(pieces.flatMap(({ parts }) => parts.filter((_, i) => i % 2))).toEqual(['more'])
  expect(piecesOf('دیکھیں https://example.org/ur۔ شکریہ', '')[1]).toEqual({
    ...{ parts: ['https://example.org/ur'], link: 'https://example.org/ur' },
  })
})

it('makes no link of an address that hides where it leads or is no web page', () => {
  for (const text of [
    'javascript:alert(1)',
    'file:///C:/Windows/system32/calc.exe',
    'grabmux://open/x',
    'https://bank.example@evil.example/',
    `https://example.org/${'x'.repeat(2000)}`,
    'https://',
    'www.example.org',
  ]) {
    expect([text, piecesOf(text, '').filter(({ link }) => link)]).toEqual([text, []])
    expect([text, safeAddress(text)]).toEqual([text, undefined])
  }
  // The part behind a sign that turns the direction is not taken for a part of the address.
  expect(piecesOf('https://example.org/\u202egpj.exe', '')[0]?.link).toBe('https://example.org/')
  // Letters that look like others are shown as what they are.
  expect(safeAddress('https://ex\u0430mple.org')).toBe('https://xn--exmple-4nf.org/')
})

it('is not held up by thousands of signs behind a link', () => {
  const begun = performance.now()
  for (const signs of [')', ').', '(a', '.']) {
    const text = `https://example.org/${signs.repeat(5000)}`.slice(0, MOST_OF_DESCRIPTION)
    const pieces = piecesOf(`${text} x`, '')
    expect(pieces.map(({ parts }) => parts.join('')).join('')).toBe(`${text} x`)
  }
  expect(performance.now() - begun).toBeLessThan(200)
  expect(piecesOf(`(https://example.org/a_(b)).`, '')[1]?.link).toBe('https://example.org/a_(b)')
})

it('marks a phrase that goes on in the next line', () => {
  expect(piecesOf('Two cups\nof flour', '"cups of"')[0]?.parts).toEqual([
    ...['Two ', 'cups\nof', ' flour'],
  ])
})
