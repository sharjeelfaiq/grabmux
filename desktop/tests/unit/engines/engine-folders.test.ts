import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

const app = vi.hoisted(() => ({
  isPackaged: false,
  getAppPath: () => 'C:\\project',
  getPath: () => 'C:\\data',
}))
vi.mock('electron', () => ({ app }))
const { engineFolders } = await import('../../../src/main/engines/folders')

afterEach(() => vi.unstubAllGlobals())

it('finds the programs in development and in an installed app', () => {
  expect(engineFolders()).toEqual({ bundled: 'C:\\project\\vendor', data: 'C:\\data\\engines' })
  app.isPackaged = true
  Object.defineProperty(process, 'resourcesPath', {
    value: 'C:\\app\\resources',
    configurable: true,
  })
  expect(engineFolders().bundled).toBe(join('C:\\app\\resources', 'engines'))
})
