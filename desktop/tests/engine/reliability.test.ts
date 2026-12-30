import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { testVideo } from '../../scripts/reliability'
import type { Programs } from '@shared/backend/engines/programs'
import type { QualityChoice } from '../../../shared/src/facts/video/quality'
import { fakeEngine, sampleText } from '../window/fake-engine'

// The script of the 50-video test with a stand-in for yt-dlp. YouTube is not contacted.
let folder: string
let programs: Programs
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-reliability-test-'))
  const videos = {
    checks_0001: { readError: sampleText('bot-check.txt') },
    broken_0001: { download: 'broken' as const },
  }
  programs = JSON.parse(fakeEngine(join(folder, 'engine'), videos)) as Programs
})
afterAll(() => rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }))

const test = (id: string, quality: QualityChoice) =>
  testVideo(programs, { id, link: `https://www.youtube.com/watch?v=${id}`, quality })

it('passes a good file and explains a bad one', async () => {
  expect(await test('works_00001', { kind: 'audio' })).toEqual({ result: 'passed', file: 'aac' })
  // The stand-in saves a tiny picture although 2160p was offered.
  expect(await test('works_00002', { kind: 'best' })).toMatchObject({
    result: 'failed',
    reason: expect.stringContaining('instead of 2160p') as string,
  })
  expect(await test('broken_0001', { kind: 'best' })).toMatchObject({
    result: 'failed',
    reason: expect.stringContaining('check') as string,
  })
})

it('stops at the bot check', async () => {
  expect(await test('checks_0001', { kind: 'best' })).toMatchObject({
    result: 'stopped',
    reason: expect.stringContaining('bot-check') as string,
  })
})
