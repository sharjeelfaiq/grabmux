import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { downloadVideo, type DownloadResult } from '@shared/backend/downloads/download-video'
import { failureKind } from '@shared/backend/downloads/failure-kind'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { listQualities, soundOf } from '@shared/backend/video/qualities'
import { isMusic, type Site } from '../../../shared/src/facts/sites/sites'
import { ffmpeg, ffprobe, programs as bundled } from './local-video'
import { serveSites, STAND_INS, UNTESTED, type MadeUpSites } from './made-up-sites'
import { SITE_FAULTS } from './site-faults'
import { makeStandInMedia, SECONDS } from './stand-in-media'

// The real yt-dlp and FFmpeg, and a stand-in for every site that Grabmux knows. The stand-ins say what the
// samples say, so these tests find faults of Grabmux. They never show that a real site works (GM-529).
let root: string
let sites: MadeUpSites
let programs: Programs
beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-faulty-'))
  makeStandInMedia(join(root, 'media'))
  makeStandInMedia(join(root, 'other'), 'testsrc2', 880)
  sites = await serveSites(join(root, 'media'), join(root, 'other'))
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  // A silent server is given up after two seconds, not after twenty.
  const leadingArgs = ['--proxy', sites.proxy, '--socket-timeout', '2']
  programs = { ...bundled, ytDlp: { ...bundled.ytDlp, keep, leadingArgs } }
})
afterAll(() => {
  sites.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

const faults = Object.keys(SITE_FAULTS)
/**
 * All of them take minutes, so they run at night. Before each change, every site has three faults and every
 * fault has some sites. Another number takes others.
 */
const isAll = process.env['GRABMUX_ALL_FAULTS'] === '1'
const turn = Number(process.env['GRABMUX_SEED'] ?? 0)
const pairs = STAND_INS.flatMap((site, at) =>
  faults
    .filter((_, i) => isAll || (i + at + turn) % Math.floor(faults.length / 3) === 0)
    .map((fault) => [site, fault] as const),
)

/** What can be seen and heard, whatever kind of file it is in. */
const fingerprint = (file: string, stream: 'v' | 'a') =>
  execFileSync(ffmpeg, [
    ...['-v', 'error', '-xerror', '-i', file, '-map', `0:${stream}:0`],
    ...(stream === 'v' ? ['-pix_fmt', 'yuv420p', '-fps_mode', 'passthrough'] : ['-ac', '1']),
    ...['-f', stream === 'v' ? 'md5' : 'null', '-'],
  ]).toString()
const lengthOf = (file: string) =>
  Number(
    execFileSync(ffprobe, [
      ...['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
    ]).toString(),
  )

async function save(site: Site, name: string) {
  const fault = SITE_FAULTS[name]!
  const run = `${STAND_INS.indexOf(site)}-${faults.indexOf(name)}`
  const { details, infoJson } = sites.read(site, fault, run)
  const saveFolder = join(root, run)
  mkdirSync(saveFolder)
  const settings = downloadSettings(
    { kind: isMusic(site) ? 'audio' : 'best' },
    listQualities(details).map(({ resolution }) => resolution),
    soundOf(details),
  )
  const request = { programs, infoJson, video: details, saveFolder, settings, retrySleep: '0' }
  const result = await downloadVideo(request).result
  return { result, saveFolder, asked: sites.asked(run) }
}

/** In a few words, for whoever reads that it failed. */
const inWords = (result: DownloadResult) =>
  result.status === 'failed'
    ? result.step === 'check'
      ? JSON.stringify(result.problem)
      : result.output.slice(-600)
    : result.status

it.concurrent.each(pairs)('%s, which %s', async (site, name) => {
  const { result, saveFolder, asked } = await save(site, name)
  // Nobody hears how large the small files of a video in pieces are. So Grabmux does not notice when half of one
  // is missing, or when it was replaced at that moment. docs/reliability.md has both as known limits.
  const isInPieces = asked.some((file) => file.endsWith('.ts'))
  if (isInPieces && /^(ends early|has another video)/.test(name)) return
  const { ends: usual, endsOnUntested } = SITE_FAULTS[name]!
  const ends = (site === UNTESTED && endsOnUntested) || usual
  const said = `${inWords(result)}\nAsked for: ${asked.join(', ')}`
  if (ends !== 'saved') {
    if (result.status !== 'failed') throw new Error(`It was accepted: ${said}`)
    expect(ends, said).toContain(await failureKind(result, site))
    // Nothing that looks finished is left for the user.
    expect(readdirSync(saveFolder).filter((file) => !file.startsWith('.'))).toEqual([])
    return
  }
  if (result.status !== 'saved') throw new Error(`It was refused: ${said}`)
  expect(lengthOf(result.file), said).toBeCloseTo(SECONDS, 0)
  fingerprint(result.file, 'a')
  if (isMusic(site)) return
  // From start to end one of the two that the site has.
  const originals = ['media', 'other'].flatMap((folder) =>
    ['picture.mp4', 'picture.webm'].map((file) => fingerprint(join(root, folder, file), 'v')),
  )
  expect(originals, said).toContain(fingerprint(result.file, 'v'))
})
