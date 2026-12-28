import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { readersFor } from '@shared/backend/video/readers'
import { commonArgs, isMessage } from '@shared/backend/engines/yt-dlp'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import {
  badLink,
  BAD_LINKS,
  FORWARDS,
  GOOD_LINKS,
  LONG_LINK,
  pretendInternet,
  sayAll,
  type PretendInternet,
} from '../../../../shared/tests/pretend-internet'
import { hasYtDlp } from '../../yt-dlp-code'

// The real yt-dlp of the phone. A proxy in this test plays the internet, so no site is contacted.
const withEngine = hasYtDlp ? describe : describe.skip
jest.setTimeout(60_000)

withEngine('short links', () => {
  let internet: PretendInternet
  let programs: Programs
  let app: string
  beforeAll(async () => {
    const root = mkdtempSync(join(tmpdir(), 'grabmux-short-'))
    const assets = join(__dirname, '../../../engine/assets/common')
    app = join(
      assets,
      readdirSync(assets).find((name) => name.startsWith('yt-dlp'))!,
    )
    const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
    const none = { path: '/not-there/none', version: '1' }
    programs = { ytDlp: { ...none, keep }, js: none, ffmpeg: none, ffprobe: none }
    internet = await pretendInternet(keep!.plugins, FORWARDS)
  })
  beforeEach(() => {
    internet.asked.length = 0
    internet.atHome.length = 0
  })
  afterAll(() => internet.close())

  const read = async (link: string, way = internet.proxy, env?: Record<string, string>) => {
    const check = checkVideoLink(link)
    if (!check.ok) throw new Error(check.message)
    const { id, url } = check
    const args = [...commonArgs(programs, id, programs.ytDlp.keep), ...readersFor(id, url)]
    const said = await sayAll('/usr/bin/python3', [app, ...args, ...way, '-J', '--', url], env)
    const messages = said.split('\n').filter(isMessage).join('\n')
    return { said, kind: classifyFailure(messages) }
  }

  it.each(GOOD_LINKS)('are followed to their video: %s', async (link, ...steps) => {
    const { said } = await read(link)
    const last = new URL(steps.at(-1)!, link).href.replace(/^http:/, 'https:')
    expect(said).toContain(`It leads to ${last}\n`)
    expect(internet.asked[0]).toBe(link)
  })

  it.each(Object.keys(BAD_LINKS))('never leave their site: %s', async (name) => {
    const { kind, said } = await read(badLink(name))
    expect([kind, said.includes('Traceback')]).toEqual(['elsewhere', false])
    expect(new Set(internet.asked)).toEqual(new Set([badLink(name)]))
    expect(internet.atHome).toEqual([])
  })

  it('end after five steps', async () => {
    expect((await read(LONG_LINK)).kind).toBe('elsewhere')
    expect(internet.asked).toHaveLength(5)
  })

  it('ask no name that has a number at home', async () => {
    const { kind } = await read('https://lnkd.in/good1', ['--proxy', ''], {
      PRETEND_NUMBER: `${internet.port}`,
    })
    expect(kind).toBe('home-address')
    expect(internet.asked).toEqual([])
  })

  it('are not opened at all without the file that follows them', async () => {
    const usual = programs
    programs = { ...programs, ytDlp: { path: 'x', version: '1' } }
    try {
      expect((await read('https://lnkd.in/good1')).kind).toBe('elsewhere')
      expect(internet.asked).toEqual([])
    } finally {
      programs = usual
    }
  })
})
