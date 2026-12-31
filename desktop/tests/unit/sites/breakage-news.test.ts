import { expect, it } from 'vitest'
import type { BreakageList } from '../../../scripts/breakage-list'
import { news } from '../../../scripts/breakage-news'

const YT_DLP = 'https://github.com/yt-dlp/yt-dlp'
const list: BreakageList = {
  from: '2026-01-01',
  to: '2026-03-31',
  stable: {},
  breakages: [
    {
      site: 'snapchat',
      function: 'videos',
      partial: false,
      note: 'No video can be read',
      reports: [`${YT_DLP}/issues/1`],
      reported: '2026-03-01',
      noticed: null,
      repairs: [],
    },
  ],
}
const issue = (number: number, title: string) => ({
  number,
  title,
  created_at: '2026-04-02T10:00:00Z',
  user: { login: 'somebody' },
})
const commit = (message: string) => ({
  sha: '0123456789abcdef',
  commit: { message, author: { name: 'Somebody' }, committer: { date: '2026-04-03T10:00:00Z' } },
})

/** Answers like GitHub, and keeps the addresses. */
function github(issues: object[] = [], commits: object[] = []) {
  const asked: string[] = []
  const read = (address: string) => {
    asked.push(address)
    if (address.includes('/search/')) {
      return Promise.resolve({ items: address.includes('is%3Aissue') ? issues : [] })
    }
    if (address.includes('/commits?')) return Promise.resolve(commits)
    const isPreview = address.includes('nightly')
    return Promise.resolve(
      (isPreview ? ['2026.04.03.232700', '2026.03.30.232700'] : ['2026.04.04']).map((tag_name) => ({
        tag_name,
        created_at: '2026-04-04T12:00:00Z',
      })),
    )
  }
  return { asked, read }
}

it('shows new reports, repairs and versions of the known sites', async () => {
  const { read } = github(
    [
      issue(1, '[Snapchat] is in the list already'),
      issue(7, '[TwitchClips] KeyError'),
      issue(8, '[Kickstarter] fails'),
      issue(9, '[kick:clips] fails'),
    ],
    [
      commit(`[ie/twitter] Fix extractor (#10)\n\nCloses #7, Closes #6\nFixes ${YT_DLP}/issues/5`),
      commit('[ie/other] Fix extractor (#11)'),
    ],
  )
  const text = await news(list, list.to, read)
  expect(text).toContain('Twitch  #7  [TwitchClips] KeyError')
  expect(text).toContain('Kick  #9')
  expect(text).toContain('X  012345678  [ie/twitter] Fix extractor (#10)  (for #7, #6, #5)')
  expect(text).toContain('2026.04.03.232700')
  expect(text).toContain('Still open in the list, look at them again\n  Snapchat')
  expect(text).not.toMatch(/Kickstarter|other|in the list already|2026\.03\.30|somebody/i)
})

it('shows what strangers wrote as harmless text', async () => {
  const { read } = github([issue(7, `twitch \u001b[31m\u202e\nred ${'long '.repeat(90)}`)])
  const text = await news(list, list.to, read)
  // eslint-disable-next-line no-control-regex
  expect(text).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u202e]/)
  const line = text.split('\n').find((line) => line.includes('#7'))
  expect(line).toContain('twitch [31m red long')
  expect(line!.length).toBeLessThan(200)
})

it('asks only GitHub, and says when it could not read everything', async () => {
  const many = Array.from({ length: 100 }, (_, number) => issue(number + 100, 'twitch'))
  const { asked, read } = github(many)
  expect(await news(list, '2026-04-01', read)).toContain('Not everything was read: New reports')
  expect(asked.filter((address) => !address.startsWith('https://api.github.com/'))).toEqual([])
  expect(asked.length).toBeLessThan(20)
})

it('refuses a day that is none', async () => {
  await expect(news(list, 'yesterday', github().read)).rejects.toThrow('2026-12-01')
})
