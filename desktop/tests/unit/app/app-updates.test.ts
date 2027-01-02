import { expect, it, vi } from 'vitest'
import { AppUpdates, installWhenIdle, type Updater } from '@shared/backend/app/app-updates'

function updaterWith(changes: Partial<Updater> = {}, version = '1.1.0') {
  let report: (progress: { percent: number }) => void = () => undefined
  const updater = {
    checkForUpdates: vi.fn(() =>
      Promise.resolve({ isUpdateAvailable: version !== '1.0.0', updateInfo: { version } }),
    ),
    downloadUpdate: vi.fn(() => Promise.resolve()),
    quitAndInstall: vi.fn(),
    on: vi.fn((_event: string, listener: typeof report) => (report = listener)),
    ...changes,
  }
  const updates = new AppUpdates('1.0.0', () => Promise.resolve(updater))
  return { updater, updates, report: (percent: number) => report({ percent }) }
}

it('only finds a newer version, and waits for the user with everything else', async () => {
  const { updater, updates } = updaterWith()
  expect(await updates.check()).toMatchObject({ update: '1.1.0', isReady: false, problem: null })
  await updates.install()
  expect(updater.downloadUpdate).not.toHaveBeenCalled()
  expect(updater.quitAndInstall).not.toHaveBeenCalled()

  expect(await updates.download()).toMatchObject({ isReady: true, progress: null })
  expect(updater.quitAndInstall).not.toHaveBeenCalled()
  await updates.install()
  expect(updater.quitAndInstall).toHaveBeenCalledExactlyOnceWith(true, true)
})

it('offers nothing when this is the newest version', async () => {
  const { updater, updates } = updaterWith({}, '1.0.0')
  expect(await updates.check()).toMatchObject({ update: null, problem: null })
  await updates.download()
  expect(updater.downloadUpdate).not.toHaveBeenCalled()
})

it('keeps the reason of a failed check and tries again later', async () => {
  const checkForUpdates = vi.fn().mockRejectedValueOnce(new Error('net::ERR'))
  checkForUpdates.mockResolvedValue({ isUpdateAvailable: true, updateInfo: { version: '1.1.0' } })
  const { updates } = updaterWith({ checkForUpdates })
  expect(await updates.check()).toMatchObject({
    update: null,
    checkedAt: null,
    problem: expect.stringContaining('could not check') as string,
  })
  expect(await updates.check()).toMatchObject({ update: '1.1.0', problem: null })
})

it('shows progress, downloads once, and can try again after a failure', async () => {
  let fail: (error: Error) => void = () => undefined
  const downloadUpdate = vi
    .fn<() => Promise<unknown>>()
    .mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)))
    .mockResolvedValue(undefined)
  const { updater, updates, report } = updaterWith({ downloadUpdate })
  await updates.check()
  const first = updates.download()
  await vi.waitFor(() => expect(downloadUpdate).toHaveBeenCalled())
  report(41.7)
  expect(updates.status().progress).toBe(41)
  await Promise.all([updates.download(), updates.check()])
  expect(downloadUpdate).toHaveBeenCalledOnce()
  expect(updater.checkForUpdates).toHaveBeenCalledOnce()

  fail(new Error('sha512 checksum mismatch'))
  expect(await first).toMatchObject({ isReady: false, progress: null, update: '1.1.0' })
  expect(updates.status().problem).toContain('could not be downloaded')
  expect(await updates.download()).toMatchObject({ isReady: true, problem: null })
})

it('installs nothing while something is on its way', async () => {
  const { updater, updates } = updaterWith()
  await updates.check()
  await updates.download()
  const stopEverything = vi.fn(() => Promise.resolve())
  const install = async (now: { isDownloading?: true; isCopying?: true; isMoving?: true }) => {
    const { isMoving = false, isDownloading = false, isCopying = false } = now
    const options = { appUpdates: updates, sending: { isMoving }, systemEndsApp: false }
    const work = { isDownloading, isCopying, stopEverything }
    return (await installWhenIdle(options as never, work, false)).problem
  }
  expect(await install({ isDownloading: true })).toContain('is downloading')
  expect(await install({ isMoving: true })).toContain('is being sent')
  expect(await install({ isCopying: true })).toContain('are being copied')
  expect(stopEverything).not.toHaveBeenCalled()
  expect(updater.quitAndInstall).not.toHaveBeenCalled()
  expect(await install({})).toBeNull()
  expect(stopEverything).toHaveBeenCalledOnce()
  expect(updater.quitAndInstall).toHaveBeenCalledOnce()
})
