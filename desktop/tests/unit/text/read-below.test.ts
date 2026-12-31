import { beforeEach, expect, it, vi } from 'vitest'
import { openLink } from '@shared/backend/app/open-page'
import { HistoryStore } from '@shared/backend/database/history'
import { TextStore } from '@shared/backend/database/texts'
import { VideoTexts } from '@shared/backend/text/video-texts'
import { openDatabase, textsIn } from '../../../src/main/database/open-database'

const track = { id: 'en', name: 'English', isAutomatic: false }
const said = {
  ...{ title: 'Bread', tracks: [track], track },
  paragraphs: [{ seconds: 0, text: 'Knead the dough.', lines: [{ at: 0, seconds: 0 }] }],
}
const below = 'Two cups of flour\n\nhttps://example.org'
const page = { writeClipboard: vi.fn(() => Promise.resolve()), saveText: vi.fn() }
const readings = { find: vi.fn(), lookUp: vi.fn() }
let texts: TextStore
let reader: VideoTexts
beforeEach(() => {
  vi.clearAllMocks()
  readings.find.mockReset()
  const history = new HistoryStore(openDatabase(':memory:'))
  history.add({ id: 'bread', title: 'Bread', durationSeconds: 60 }, { kind: 'best' }, 'C:\\b.mp4')
  texts = new TextStore(textsIn(':memory:'))
  page.saveText.mockResolvedValue(true)
  const parts = [{ ...page, history, texts }, {}, readings, () => undefined]
  reader = new VideoTexts(...(parts as unknown as ConstructorParameters<typeof VideoTexts>))
})

it('copies and saves the words below a video before what is said in it', async () => {
  texts.putDescription('bread', below)
  texts.put('bread', said)
  await reader.getForPage({ videoId: 'bread' })
  const wanted = { videoId: 'bread', language: 'en' }
  expect(await reader.copy({ ...wanted, words: '' })).toBe('done')
  expect(page.writeClipboard).toHaveBeenLastCalledWith(`${below}\n\nKnead the dough.\n`)
  await reader.copy({ ...wanted, words: 'dough' })
  expect(page.writeClipboard).toHaveBeenLastCalledWith('Knead the dough.\n')
  await reader.copy({ videoId: 'bread', words: 'flour' })
  expect(page.writeClipboard).toHaveBeenLastCalledWith(`${below}\n`)
  await reader.save({ videoId: 'bread', words: '' })
  expect(page.saveText).toHaveBeenLastCalledWith('Bread.txt', `${below}\n`)
})

it('shows the words of a video that is only read, and none that say the same as its title', () => {
  readings.find.mockReturnValue({
    details: { title: '#kites' },
    infoJson: JSON.stringify({ description: '#kites' }),
  })
  expect(reader.description('kites')).toBe('')
  readings.find.mockReturnValue({
    details: { title: 'Kites' },
    infoJson: JSON.stringify({ description: '#kites' }),
  })
  expect(reader.description('kites')).toBe('#kites')
  readings.find.mockReturnValue(undefined)
  expect(reader.description('kites')).toBe('')
  texts.putDescription('bread', 'bread')
  expect(reader.description('bread')).toBe('')
})

it('asks no site again for a text that it does not have, except YouTube', async () => {
  const load = vi.spyOn(reader, 'load').mockResolvedValue({ status: 'none' })
  for (const videoId of ['instagram:bread', 'bread']) {
    texts.putDescription(videoId, below)
    texts.put(videoId)
    expect(await reader.getForPage({ videoId })).toEqual({ status: 'none' })
  }
  // Only YouTube, which may have made its captions meanwhile.
  expect(load.mock.calls.map(([{ videoId }]) => videoId)).toEqual(['bread'])
})

it('opens a link of a stranger only after a yes to its whole address', async () => {
  const openPage = vi.fn(() => Promise.resolve())
  const askToOpen = vi.fn(() => Promise.resolve(false))
  const open = (address: string) => openLink({ openPage, askToOpen }, address)
  expect(await open('https://example.org/a')).toBeNull()
  expect(askToOpen).toHaveBeenLastCalledWith('https://example.org/a')
  expect(openPage).not.toHaveBeenCalled()
  askToOpen.mockResolvedValue(true)
  expect(await open('https://EXAMPLE.org')).toBeNull()
  expect(openPage).toHaveBeenLastCalledWith('https://example.org/')
  openPage.mockRejectedValueOnce(new Error('No browser'))
  expect(await open('https://example.org')).toContain('could not open your browser')
  askToOpen.mockClear()
  for (const bad of ['file:///C:/Windows', 'grabmux://open/x', 'https://a@b.example', 'x']) {
    expect(await open(bad)).toContain('not the address of a web page')
  }
  expect(askToOpen).not.toHaveBeenCalled()
})
