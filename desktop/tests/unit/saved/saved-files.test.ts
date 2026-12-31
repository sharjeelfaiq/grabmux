import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ protocol: {} }))
vi.mock('../../../src/main/platform/sounds', () => ({
  soundOnDevice: (name: string) =>
    Promise.resolve(name === 'Windows Notify' ? join(folder, 'sound.wav') : null),
}))
const { partOf, savedFileAnswer } = await import('../../../src/main/watch/saved-files')

const folder = mkdtempSync(join(tmpdir(), 'grabmux-watch-'))
afterAll(() => rmSync(folder, { recursive: true, force: true }))
const file = (name: string, text = '0123456789') => {
  const path = join(folder, name)
  writeFileSync(path, text)
  return path
}
const answer = savedFileAnswer({
  list: () => [
    { id: 1, file: file('one.mp4') },
    { id: 2, file: folder, files: [{ file: file('a.mkv') }, { file: file('b.webm', 'second') }] },
    { id: 3, file: file('text.txt') },
    { id: 4, file: join(folder, 'gone.mp4') },
    { id: 5, file: file('photo.JPG') },
    ...['m4a', 'mp3', 'opus', 'ogg', 'aac', 'flac', 'wav'].map((ending, i) => ({
      ...{ id: 10 + i, file: file(`sound.${ending}`) },
    })),
  ],
})
const ask = (path: string, range?: string) =>
  answer({ url: `saved://grabmux/${path}`, headers: new Headers(range ? { range } : {}) })

describe('the files that the page may show', () => {
  it('gives the whole file or the part that is asked for', async () => {
    const whole = await ask('1/0')
    expect([whole.status, whole.headers.get('content-type')]).toEqual([200, 'video/mp4'])
    expect(await whole.text()).toBe('0123456789')
    const part = await ask('1/0', 'bytes=2-4')
    expect([part.status, part.headers.get('content-range')]).toEqual([206, 'bytes 2-4/10'])
    expect(await part.text()).toBe('234')
    expect(await (await ask('2/1')).text()).toBe('second')
  })

  it('gives every kind of sound that Grabmux saves', async () => {
    for (const id of [10, 11, 12, 13, 14, 15, 16]) {
      const { status, headers } = await ask(`${id}/0`)
      expect([status, headers.get('content-type')]).toEqual([
        ...[200, expect.stringMatching(/^audio\//)],
      ])
    }
  })

  it('gives a saved photo', async () => {
    const { status, headers } = await ask('5/0')
    expect([status, headers.get('content-type')]).toEqual([200, 'image/jpeg'])
  })

  it('gives a notification sound of Windows by its name', async () => {
    const of = async (name: string) => {
      const { status } = await answer({ url: `saved://windows/${name}`, headers: new Headers() })
      return status
    }
    expect(await Promise.all(['Windows%20Notify', 'other', '1/0', '%'].map(of))).toEqual([
      ...[200, 404, 404, 404],
    ])
  })

  it('gives nothing else on this PC', async () => {
    const paths = ['3/0', '4/0', '9/0', '1/1', '2/7', '', '1', '1/0/x', '../one.mp4', 'one.mp4']
    for (const path of paths) expect((await ask(path)).status, path).toBe(404)
    expect((await ask('1/0', 'bytes=50-')).status).toBe(416)
  })

  it('reads every kind of range', () => {
    expect(partOf(null, 10)).toEqual({ start: 0, end: 9 })
    expect(partOf('bytes=3-', 10)).toEqual({ start: 3, end: 9 })
    expect(partOf('bytes=-4', 10)).toEqual({ start: 6, end: 9 })
    expect(partOf('bytes=0-99', 10)).toEqual({ start: 0, end: 9 })
    expect(partOf('bytes=-', 10)).toBeNull()
    expect(partOf('bytes=5-2', 10)).toBeNull()
  })
})
