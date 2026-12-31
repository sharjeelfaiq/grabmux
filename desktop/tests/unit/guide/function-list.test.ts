import { expect, it } from 'vitest'
import type { AppName } from '@shared/facts/app/function-parts'
import { aboutFunction, FUNCTION_IDS } from '@shared/facts/app/functions'
import { OTHER_WORDS } from '@shared/facts/guide/function-words'
import { HOW_TO } from '@shared/facts/guide/how-to'
import { hasWords, placeOf } from '@shared/ui/guide/function-list'
import { newsText } from '@shared/ui/guide/guide-store'

const APPS: AppName[] = ['windows', 'phone']
const inApp = (app: AppName) => FUNCTION_IDS.filter((id) => aboutFunction(id)[app])

it('says for every function how to get there, or opens its line in Settings', () => {
  for (const app of APPS) {
    for (const id of inApp(app)) {
      const isLine = ['setting', 'sites', 'apps'].includes(placeOf(id, app)?.to ?? '')
      expect(HOW_TO[id] !== undefined || isLine, `${id}, ${app}`).toBe(true)
    }
  }
})

it('has two or three short steps, which are sentences', () => {
  const steps = Object.values(HOW_TO).flatMap((how) =>
    'windows' in how ? [how.windows, how.phone] : [how],
  )
  for (const step of steps.flat()) {
    expect(step).toMatch(/^[A-Z][^!?]+\.$/)
    expect(step.split(' ').length, step).toBeLessThanOrEqual(18)
  }
})

it('leads only to places that the app has', () => {
  expect(inApp('windows').map((id) => placeOf(id, 'windows')?.to)).not.toContain('statuses')
  expect(inApp('windows').map((id) => placeOf(id, 'windows')?.to)).not.toContain('search')
  expect(placeOf('statuses', 'phone')).toEqual({ to: 'statuses' })
  expect(placeOf('follow', 'phone')).toEqual({ to: 'following' })
  expect(placeOf('theme', 'windows')).toEqual({ to: 'setting', group: 'App', line: 'Theme' })
  for (const app of APPS) expect(placeOf('appsPage', app)).toEqual({ to: 'apps' })
  expect(placeOf('part', 'windows')).toBeNull()
})

it('finds a function by the words that people use', () => {
  const first = {
    mp3: 'audio',
    'auto download': 'follow',
    'dark mode': 'theme',
    'cut video': 'part',
    login: 'signIn',
    captions: 'subtitles',
    wifi: 'dataLimit',
    'WhatsApp status': 'statuses',
    'read text': 'readText',
    schedule: 'startLater',
    'install on pc': 'appsPage',
  }
  for (const [typed, id] of Object.entries(first)) {
    expect(
      FUNCTION_IDS.filter((one) => hasWords(one, typed)),
      typed,
    ).toContain(id)
  }
  expect(FUNCTION_IDS.filter((id) => hasWords(id, 'xylophone'))).toEqual([])
  expect(FUNCTION_IDS.every((id) => hasWords(id, '  '))).toBe(true)
  expect(FUNCTION_IDS.filter((id) => !OTHER_WORDS[id])).toEqual(['openInGrabmux', 'iconMenu'])
})

it('names at most two new functions after an update', () => {
  expect(newsText(['statuses', 'theme', 'follow'])).toBe(
    'New in this version: Follow a channel, and WhatsApp statuses.',
  )
  expect(newsText(['theme'])).toBe('New in this version: Theme.')
})
