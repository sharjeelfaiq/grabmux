import { describe, expect, it } from 'vitest'
import { decodeText, readLinkFile, writeLinkFile } from '../../src/facts/saved/link-file'

const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`

describe('readLinkFile', () => {
  it('skips empty lines and notes, and counts what is there again', () => {
    const text = [
      '\uFEFF# Birds',
      watch('kites_00001'),
      '',
      '   ',
      ' https://youtu.be/kites_00001?si=x ',
      '#https://youtu.be/other_00001',
      'https://vimeo.com/22439234',
      'call the bird club',
      'https://www.youtube.com/playlist?list=PLmadeUpList0000000000000000000001',
    ].join('\r\n')
    const found = readLinkFile('Birds of prey.txt', text)
    expect(found).toMatchObject({
      links: [watch('kites_00001'), 'https://vimeo.com/22439234'],
      leftOut: 0,
      file: { name: 'Birds of prey', repeated: 1 },
    })
    if (typeof found === 'string') throw new Error(found)
    expect(found.refused.map(({ text }) => text)).toEqual([
      'call the bird club',
      'https://www.youtube.com/playlist?list=PLmadeUpList0000000000000000000001',
    ])
    expect(found.refused[1]?.message).toContain('Paste it on its own.')
  })

  it('takes a single link too, and all of a long file', () => {
    expect(readLinkFile('one.txt', watch('kites_00001'))).toMatchObject({ links: [{}] })
    const many = Array.from({ length: 5000 }, (_, n) => watch(`${n}`.padStart(11, '0')))
    expect(readLinkFile('.txt', many.join('\n'))).toMatchObject({
      links: many,
      file: { name: 'Links' },
    })
  })

  it.each([
    ['\n# only a note\n', 'There is no link in this file.'],
    ['', 'There is no link in this file.'],
    ['\x89PNG\r\n\x1a\n\0\0', 'This file is not a text.'],
  ])('refuses %j', (text, message) => {
    expect(readLinkFile('a.txt', text)).toContain(message)
  })
})

it('reads what Notepad writes', () => {
  const text = 'https://youtu.be/kites_00001\r\n'
  const wide = Buffer.from(`\uFEFF${text}`, 'utf16le')
  expect(decodeText(wide)).toBe(text)
  expect(decodeText(Buffer.from(wide).swap16())).toBe(text)
  expect(decodeText(Buffer.from(text))).toBe(text)
})

it('writes a file that it can read again', () => {
  const videos = [
    { title: 'Red kites\nover the valley', url: watch('kites_00001') },
    { title: watch('kites_00002'), url: watch('kites_00002') },
  ]
  const text = writeLinkFile(videos)
  expect(text).toBe(
    `# Red kites over the valley\n${watch('kites_00001')}\n${watch('kites_00002')}\n`,
  )
  expect(readLinkFile('queue.txt', text)).toMatchObject({
    links: videos.map(({ url }) => url),
    refused: [],
  })
})

it('shows nothing of a file with sign-ins, which somebody took for a list', () => {
  const text = '# Netscape HTTP Cookie File\n.kites.example\tTRUE\t/\tTRUE\t0\tSID\tk3y\n'
  const answer = readLinkFile('cookies.txt', text)
  expect(answer).toMatch(/^This file has sign-ins in it and no links/)
  expect(answer).not.toContain('k3y')
})
