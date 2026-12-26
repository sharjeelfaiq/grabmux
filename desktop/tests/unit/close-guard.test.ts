import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { askBeforeClosing, closeQuestion } from '../../src/main/close-guard'

function setUp(isDownloading: boolean, answer = true) {
  const events = new EventEmitter()
  let closed = false
  const close = () => {
    let prevented = false
    events.emit('close', { preventDefault: () => (prevented = true) })
    if (!prevented) closed = true
  }
  const window = { on: events.on.bind(events), close }
  const work = { isDownloading, stopEverything: vi.fn(() => Promise.resolve()) }
  const confirm = vi.fn(() => Promise.resolve(answer))
  askBeforeClosing(window as never, work, confirm)
  return { close, work, confirm, isClosed: () => closed }
}

it('closes without asking when nothing is running', async () => {
  const { close, work, confirm, isClosed } = setUp(false)
  close()
  await vi.waitFor(() => expect(isClosed()).toBe(true))
  expect(confirm).not.toHaveBeenCalled()
  expect(work.stopEverything).toHaveBeenCalledOnce()
})

it('asks once during a download and stops it before closing', async () => {
  const { close, work, confirm, isClosed } = setUp(true)
  close()
  close()
  await vi.waitFor(() => expect(isClosed()).toBe(true))
  expect(confirm).toHaveBeenCalledOnce()
  expect(work.stopEverything).toHaveBeenCalledOnce()
})

it('stays open when the user keeps the download, and asks again next time', async () => {
  const { close, work, confirm, isClosed } = setUp(true, false)
  close()
  await new Promise((done) => setTimeout(done, 10))
  close()
  await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(2))
  expect(isClosed()).toBe(false)
  expect(work.stopEverything).not.toHaveBeenCalled()
})

it('says what happens to a recording, which is another thing than with a download', () => {
  expect(closeQuestion(false).buttons).toEqual(['Keep downloading', 'Stop and close'])
  expect(closeQuestion(true).buttons).toEqual(['Keep recording', 'Save and close'])
  expect(closeQuestion(true).detail).toContain('saves it')
})
