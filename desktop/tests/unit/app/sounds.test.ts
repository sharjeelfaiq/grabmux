import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'

// As in a window test, where another folder may stand in for the one of Windows.
vi.hoisted(() => Object.assign(process, { defaultApp: true }))
const { lookAtSounds, soundOnDevice } = await import('../../../src/main/platform/sounds')

const folder = mkdtempSync(join(tmpdir(), 'grabmux-sounds-'))
beforeAll(() => {
  for (const name of ['Windows Notify.wav', 'chimes.WAV', 'Alarm01.wav', 'Ring10.wav', 'a.txt']) {
    writeFileSync(join(folder, name), 'sound')
  }
  mkdirSync(join(folder, 'Festival.wav'))
  vi.stubEnv('GRABMUX_TEST_SOUNDS', folder)
  vi.stubEnv('GRABMUX_TEST_QUIET', 'free')
})
afterEach(() => {
  vi.stubEnv('GRABMUX_TEST_SOUNDS', folder)
  vi.stubEnv('GRABMUX_TEST_QUIET', 'free')
})
afterAll(() => {
  vi.unstubAllEnvs()
  rmSync(folder, { recursive: true, force: true })
})

it('lists the short sounds of Windows by their names', async () => {
  const device = ['chimes', 'Windows Notify']
  expect(await lookAtSounds()).toEqual({ device, outside: [], silence: null })
})

it('says when Windows wants quiet, but not when it does not know', async () => {
  vi.stubEnv('GRABMUX_TEST_QUIET', 'quiet')
  expect(await lookAtSounds()).toMatchObject({ silence: 'do-not-disturb' })
  vi.stubEnv('GRABMUX_TEST_QUIET', 'unknown')
  expect(await lookAtSounds()).toMatchObject({ silence: null })
})

it('has no list on a PC without that folder', async () => {
  vi.stubEnv('GRABMUX_TEST_SOUNDS', join(folder, 'gone'))
  expect(await lookAtSounds()).toMatchObject({ device: [] })
})

it('gives the file of such a sound, and of nothing else', async () => {
  expect(await soundOnDevice('Windows Notify')).toBe(join(folder, 'Windows Notify.wav'))
  for (const name of ['Alarm01', 'a.txt', 'a', '../secret', '', 'Festival']) {
    expect(await soundOnDevice(name), name).toBeNull()
  }
})
