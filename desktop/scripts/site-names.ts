// Writes the list of sites that yt-dlp knows and nobody tested with Grabmux. Both apps search it.
// Run it after a new yt-dlp: npm run site-names. docs/maintenance.md explains it.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SITE_IDS } from '@shared/facts/sites/sites'

/** What yt-dlp calls the tested sites, where that is not their name here. */
const TESTED = [...SITE_IDS, 'twitter', 'vm.tiktok']
/** Not sites, but parts of yt-dlp, or kinds of pages that it only explains. */
const NO_SITES =
  /^(blob|commonmistakes|drm|generic|html5|piracy|rtmp|testurl|unicodebom|viewsource|liability|bilibili category extractor)$/
/** For adults, but yt-dlp does not mark them so. */
const FOR_ADULTS = ['cammodels', 'fc2', 'manyvids', 'oftv', 'patreon', 'soundgasm', 'stripchat']
/** yt-dlp has an entry of its own for each kind of page. Only the site itself is listed. */
const KIND =
  /(Album|AlbumPlaylist|Article|Asset|Audio|AudioAlbum|Bangumi|Broadcast|Category|Channel|Cheese|Clip|Clips|Collection|CollectionList|Course|Crew|Details|Dynamic|Embed|Embeds|Episode|Episodes|FavoritesList|Feed|Folder|Game|GameSoundtrack|Lesson|List|Live|LivePlaylist|LiveRoom|LiveTab|Lyrics|Media|MediaTab|Member|Moment|Movies|PagedVideoList|Page|PersonalPlaylist|Player|Playlist|Podcast|PodcastPlaylist|Post|Prefix|Premier|Profile|Program|ProgramSchedule|Radio|Recording|Recordings|Search|Season|Section|Series|SeriesList|Session|Show|Song|SpaceAudio|SpaceVideo|Squat|Title|Track|User|UserVideosUpload|VOD|Video|Vod|VodProgram|Volume|Watchlater)$/

const nameIn = (line: string) => line.replace(/ \(CURRENTLY BROKEN\)$/, '').split(':')[0]!

/**
 * The names of the sites in yt-dlp's list. "suitable" is the same list without what is for adults,
 * because Grabmux refuses that on a site without a sign-in.
 */
export function siteNames(all: readonly string[], suitable: readonly string[]): string[] {
  const allowed = new Set(suitable)
  const refused = [
    ...all.filter((line) => !allowed.has(line)).map(nameIn),
    ...FOR_ADULTS,
    ...TESTED,
  ]
    .map((name) => name.toLowerCase())
    // A short name is also the beginning of others, like "x" and "xiaohongshu".
    .map((name) => (name.length > 3 ? { start: name } : { whole: name }))
  const names = new Map<string, string>()
  for (const line of suitable) {
    const name = nameIn(line)
    const small = name.toLowerCase()
    if (line.endsWith('(CURRENTLY BROKEN)') || NO_SITES.test(small) || names.has(small)) continue
    if (refused.some(({ start, whole }) => (start ? small.startsWith(start) : small === whole)))
      continue
    names.set(small, name)
  }
  const isPage = (name: string): boolean => {
    const site = name.replace(KIND, '')
    return site !== name && (names.has(site.toLowerCase()) || isPage(site))
  }
  return [...names.values()]
    .filter((name) => !isPage(name))
    .sort((one, other) => one.localeCompare(other, 'en', { sensitivity: 'base' }))
}

export function main(root: string): void {
  const list = (...more: string[]) =>
    execFileSync(
      join(root, 'vendor/yt-dlp/yt-dlp.exe'),
      ['--ignore-config', '--encoding', 'utf-8', '--list-extractors', ...more],
      { encoding: 'utf8', windowsHide: true },
    )
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  const names = siteNames(list(), list('--age-limit', '17'))
  writeFileSync(
    join(root, '../shared/src/facts/sites/untested-sites.json'),
    `${JSON.stringify(names, null, 2)}\n`,
  )
  console.log(`${names.length} sites that nobody tested`)
}
