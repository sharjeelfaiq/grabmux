import { openDatabase } from '@/backend/open-database'
import { HistoryStore } from '@shared/backend/database/history'
import { renameSaved } from '@shared/backend/saved/rename-saved'
import { closeAll } from '../../native/sqlite'

afterEach(closeAll)

const quality = { kind: 'best' } as const
const [before, now] = ['content://1#Kites.mp4', 'content://2#Kites.mp4']

// Android itself compares the date of a file with the time that it is told here.
it('tells Android when a backup brought a file back, and not when it was saved elsewhere', async () => {
  const history = new HistoryStore(openDatabase(':memory:', ''))
  const video = { videoId: 'kites_00001', title: 'Kites', quality, durationSeconds: 60 }
  const [id] = history.addFromCopy([{ ...video, finishedAt: 1000, file: before }], [])
  const start = Date.now()
  expect(history.restored(id!, [now], true)).toBe(true)
  history.backedUp([id!])
  const [saved] = history.list()
  expect(saved).toMatchObject({ file: now, finishedAt: 1000, isCopied: false, isBackedUp: true })
  expect(saved!.savedAt).toBeGreaterThanOrEqual(start)
  expect(history.alike([video])).toEqual([[saved]])

  const renameFile = jest.fn((_file: string, _savedAt: number, name: string) =>
    Promise.resolve({ file: `content://2#${name}.mp4` }),
  )
  const options = { history, renameFile, filesBeside: () => Promise.resolve([]) }
  expect(await renameSaved(options, { id: id!, name: 'Dragons' })).toBeNull()
  expect(renameFile).toHaveBeenCalledWith(now, saved!.savedAt, 'Dragons')
  history.restore(history.remove(id))
  expect(history.list()[0]!.savedAt).toBe(saved!.savedAt)
})
