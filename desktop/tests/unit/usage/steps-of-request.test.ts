import { expect, it } from 'vitest'
import type { RequestName, Settings } from '@shared/api'
import { SettingsStore } from '@shared/backend/database/settings'
import { stepsOf } from '@shared/backend/usage/steps-of-request'
import { FAVOURITES } from '@shared/messages/collections'
import { openDatabase } from '../../../src/main/database/open-database'

const settings = new SettingsStore(openDatabase(':memory:'), 'C:\\Videos')
const names = (name: RequestName, input: unknown) =>
  stepsOf(name, input, settings).map((step) =>
    'value' in step ? `${step.step} ${step.value}` : step.step,
  )
const best = { kind: 'best' }
const change = (input: Partial<Settings>) => names('settings:set', input)

it('knows Download for a video and for only the sound', () => {
  expect(names('download:start', { videoId: 'works_10000', quality: best })).toEqual([
    'download video',
  ])
  expect(names('queue:add', { quality: { kind: 'audio' }, start: true })).toEqual([
    'function audio',
    'download sound',
  ])
  expect(names('queue:save-link', { link: 'https://youtu.be/works_10000' })).toEqual([
    'download video',
  ])
})

it('knows that Later is no Download', () => {
  expect(names('queue:add', { quality: best })).toEqual(['function queue'])
  expect(names('queue:add-list', { quality: best, start: false })).toEqual(['function queue'])
})

it('tells which choices were made, and never what', () => {
  const quality = { ...best, name: 'Kites', part: { from: 3, to: 9 }, maxMb: 50 }
  const found = names('download:start', { quality, subtitles: { languages: ['ur'] } })
  expect(found.toSorted()).toEqual([
    'download video',
    'function ownName',
    'function part',
    'function sizeLimit',
    'function subtitles',
  ])
})

it('tells which setting was changed, and nothing when all of them come from another device', () => {
  expect(change({ theme: 'dark' })).toEqual(['function theme'])
  expect(change({ noticeRead: true })).toEqual([])
  expect(change(settings.get())).toEqual([])
})

it('tells the collections apart from the heart, which has a step of its own', () => {
  expect(names('collections:change', { id: FAVOURITES.id })).toEqual([])
  expect(names('collections:change', { id: 7 })).toEqual(['function collections'])
})

it('says nothing about what the page does by itself', () => {
  for (const name of ['history:get', 'queue:get', 'about:get', 'usage:get'] as RequestName[]) {
    expect(names(name, undefined)).toEqual([])
  }
  expect(names('queue:schedule', null)).toEqual([])
  expect(names('website:open', { page: 'home' })).toEqual([])
})
