import { expect, it } from 'vitest'
import { commonArgs } from '@shared/backend/engines/yt-dlp'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { ONLY_PUBLIC_ARGS } from '@shared/backend/engines/additions/only-public'
import type { FailureKind } from '@shared/facts/problems/failures'
import names from '@shared/facts/sites/untested-sites.json'
import { isAnywhere, isUntested, siteOf } from '@shared/facts/sites/sites'
import { checkAnyLink } from '@shared/facts/sites/untested-link'

// Every name of the list once. yt-dlp puts the name before what it says, so none of them may change the reason
// that Grabmux finds in it. That a site of the list works is not shown by this (GM-529).
const program = { path: '', version: '1' }
const programs = {
  ytDlp: { ...program, keep: { cache: 'cache', plugins: 'plugins' } },
  ...{ js: program, ffmpeg: program, ffprobe: program },
}

const SAID: [FailureKind, (name: string) => string][] = [
  ['unavailable', (name) => `ERROR: [${name}] kites: Video unavailable`],
  ['private', (name) => `ERROR: [${name}] kites: This is a private video`],
  ['region', (name) => `ERROR: [${name}] kites: This video is not available in your country`],
  ['drm', (name) => `ERROR: [${name}] kites: This video is DRM protected`],
  ['sign-in', (name) => `ERROR: [${name}] kites: This video is only for registered users`],
  ['password', (name) => `ERROR: [${name}] kites: This video is protected by a password`],
  ['extraction', (name) => `ERROR: [${name}] kites: Unable to extract title`],
  ['server', (name) => `ERROR: [${name}] kites: Unable to download webpage: HTTP Error 502`],
  ['network', (name) => `ERROR: [${name}] kites: Unable to download webpage: timed out`],
  ['unknown', (name) => `ERROR: [${name}] kites: Something that nobody has seen`],
]

/** Most names are not an address. Then they stand in one, as sites are often called. */
const hostOf = (name: string) => {
  const plain = name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-')
  return plain.includes('.') ? plain : `${plain}.example`
}

it('asks before a site of the list is tried, and lets it open public addresses only', () => {
  const wrong = names.filter((name) => {
    const link = checkAnyLink(`https://www.${hostOf(name)}/kites/red`)
    if (!link.ok) return true
    const { id: videoId } = link
    const args = commonArgs(programs, videoId)
    const isGuarded = ONLY_PUBLIC_ARGS.every((arg) => args.includes(arg))
    return (
      !isUntested(videoId) || !isAnywhere(videoId) || siteOf(videoId) !== hostOf(name) || !isGuarded
    )
  })
  expect(wrong).toEqual([])
})

it.each(SAID)('finds the reason "%s" whatever the site is called', (kind, say) => {
  const wrong = names.flatMap((name) => {
    const found = classifyFailure(say(name))
    return found === kind ? [] : [`${name}: ${found}`]
  })
  expect(wrong).toEqual([])
})
