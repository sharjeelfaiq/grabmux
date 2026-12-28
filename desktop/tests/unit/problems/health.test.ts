import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { FAILURES, type FailureKind } from '@shared/facts/problems/failures'
import { healthInWords, healthOf } from '@shared/facts/problems/health'
import { healthLines } from '@shared/ui/problems/crash'
import { Crashes } from '@shared/backend/problems/crashes'
import { SettingsStore } from '@shared/backend/database/settings'
import { getHealth, healthReport } from '@shared/backend/problems/health'
import { openDatabase } from '../../../src/main/database/open-database'

let folder: string
let options: { settings: SettingsStore; crashes: Crashes }
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-health-'))
  const settings = new SettingsStore(openDatabase(':memory:'), folder)
  options = { settings, crashes: new Crashes(join(folder, 'crashes.txt'), '1.0.0') }
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

it('counts how the last hundred downloads ended', async () => {
  const { settings } = options
  expect(healthLines(await getHealth(options))).toEqual([])
  for (let i = 0; i < 10; i++) settings.addEnd('unknown')
  for (let i = 0; i < 95; i++) settings.addEnd('saved')
  settings.addEnd('private')
  settings.addEnd('bot-check')
  settings.addEnd('private')
  settings.addEnd('disk-full')
  settings.addEnd('merge')
  expect(await getHealth(options)).toEqual({
    crashes: 0,
    saved: 95,
    site: 3,
    device: 1,
    grabmux: 1,
  })
  await options.crashes.note('page', new Error('Broken'))
  expect(healthLines(await getHealth(options))).toEqual([
    'Last 100 downloads: 95 saved, 3 refused by the site, 1 stopped by the connection or this device, 1 failed because of Grabmux.',
    'Errors that nobody expected: 1.',
  ])
  const report = await healthReport(options)
  expect(report).toMatch(/errors on this device: 1\n/)
  expect(report).toMatch(/because of Grabmux\nprivate: 2\nbot-check: 1\ndisk-full: 1\nmerge: 1$/)
})

it('blames Grabmux for what is neither the site nor the device', () => {
  const own = (Object.keys(FAILURES) as FailureKind[]).filter(
    (kind) => healthOf([kind], 0).grabmux > 0,
  )
  expect(own.sort()).toEqual(['check', 'engine', 'extraction', 'merge', 'stuck', 'unknown'])
  expect(healthInWords(healthOf(['saved'], 0))).toBe(
    'Last download: 1 saved, 0 failed because of Grabmux',
  )
})
