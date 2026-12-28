import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Database } from 'better-sqlite3'
import { SettingsStore } from '@shared/backend/database/settings'
import { RENEWAL_SCENES, RenewalWorld } from '../../../../shared/tests/engines/renewal-scenes'
import { openDatabase } from '../../../src/main/database/open-database'
import { UPDATABLE_ENGINES } from '../../../src/main/engines/store'

let database: Database
let world: RenewalWorld
function enter() {
  database = openDatabase(':memory:')
  world = new RenewalWorld(UPDATABLE_ENGINES, new SettingsStore(database, 'C:\\Videos'))
  return world
}
afterEach(() => {
  world.renewal.close()
  database.close()
  vi.useRealTimers()
})

describe('Grabmux renews its engine by itself', () => {
  it.each(RENEWAL_SCENES)('$name', async ({ play }) => {
    await play(enter())
  })

  it('renews Deno too', async () => {
    enter().newest.deno = '2.9.10'
    world.switchOn()
    await world.renewal.look(true)
    expect(world.installs).toEqual(['yt-dlp 2026.12.27', 'deno 2.9.10'])
    expect((await world.status).renewed).toHaveLength(2)
  })

  it('goes on by itself after the start, until Grabmux ends', async () => {
    vi.useFakeTimers()
    enter().switchOn()
    world.newest['yt-dlp'] = '2026.12.12'
    world.renewal.start()
    await vi.advanceTimersByTimeAsync(1000)
    const { asked } = world
    world.now += 24 * 60 * 60 * 1000
    await vi.advanceTimersByTimeAsync(60_000)
    expect(world.asked).toBe(2 * asked)
    world.renewal.close()
    world.now += 24 * 60 * 60 * 1000
    await vi.advanceTimersByTimeAsync(120_000)
    expect(world.asked).toBe(2 * asked)
  })
})
