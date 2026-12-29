import type { MenuItemConstructorOptions } from 'electron'
import { beforeEach, expect, it, vi } from 'vitest'
import { giveKeys } from '../../../src/main/window/window-keys'

const { menu } = vi.hoisted(() => ({ menu: { shown: [] as unknown[] } }))
vi.mock('electron', () => ({
  app: { isPackaged: true },
  Menu: {
    buildFromTemplate: (template: unknown[]) => template,
    setApplicationMenu: (template: unknown[]) => (menu.shown = template),
  },
}))

let saved: { windowZoom: number }
let level: number
let ready: () => void
const start = (isDevelopment?: boolean) =>
  giveKeys(
    {
      webContents: {
        on: (_event: string, act: () => void) => void (ready = act),
        setZoomLevel: (now: number) => void (level = now),
      },
    } as never,
    { get: () => saved, set: (change: object) => Object.assign(saved, change) } as never,
    isDevelopment,
  )
const items = (all = menu.shown as MenuItemConstructorOptions[]): MenuItemConstructorOptions[] =>
  all.flatMap((item) => [item, ...(Array.isArray(item.submenu) ? items(item.submenu) : [])])
const press = (key: string) =>
  items().find(({ accelerator }) => accelerator === key)!.click!(
    {} as never,
    undefined,
    {} as never,
  )

beforeEach(() => {
  saved = { windowZoom: 0 }
  level = 0
})

it('has no key in the installed app that loads the page again', () => {
  start()
  const roles = items().map(({ role }) => role)
  // Copy, paste and closing the window with a key are among these two.
  expect(roles).toEqual(expect.arrayContaining(['editMenu', 'windowMenu', 'togglefullscreen']))
  for (const role of ['reload', 'forceReload', 'toggleDevTools', 'viewMenu'])
    expect(roles).not.toContain(role)
  start(true)
  expect(items().map(({ role }) => role)).toContain('reload')
})

it('makes everything larger and smaller, and keeps the size', () => {
  start()
  press('Ctrl+=')
  press('Ctrl+numadd')
  expect([level, saved.windowZoom]).toEqual([1, 1])
  press('Ctrl+-')
  expect([level, saved.windowZoom]).toEqual([0.5, 0.5])
  level = 0
  ready()
  expect(level).toBe(0.5)
  press('Ctrl+0')
  expect([level, saved.windowZoom]).toEqual([0, 0])
})

it('goes no further than what can still be used', () => {
  start()
  for (let times = 0; times < 30; times++) press('Ctrl+Plus')
  expect(level).toBe(5)
  for (let times = 0; times < 30; times++) press('Ctrl+numsub')
  expect(level).toBe(-2)
})
