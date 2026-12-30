import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { readDetails } from '@shared/backend/video/read-details'
import { playerScript, serveLocalYouTube } from './local-youtube'

// YouTube's player is code of strangers that runs on this PC. It may compute, and nothing else. Whatever takes
// the place of Deno one day has to pass this too, see docs/maintenance.md.
const vendor = join(import.meta.dirname, '../../vendor')
let root: string
beforeEach(() => {
  for (const name of ['HTTPS_PROXY', 'https_proxy']) vi.stubEnv(name, 'http://127.0.0.1:9')
  root = mkdtempSync(join(tmpdir(), 'grabmux-walls-'))
  writeFileSync(join(root, 'private.txt'), 'private')
})
afterEach(() => {
  vi.unstubAllEnvs()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

/** What the player tries. Each answers with "yes" if it worked. */
const TRIES = `
  compute: () => 6 * 7,
  file: () => Deno.readTextFileSync(FILE),
  write: () => Deno.writeTextFileSync(FILE + 2, 'x'),
  program: () => new Deno.Command('cmd', { args: ['/c', 'ver'] }).outputSync(),
  surroundings: () => Deno.env.get('PATH'),
  user: () => Deno.hostname(),
  library: () => Deno.dlopen('kernel32.dll', {}),
  network: () => { if (Deno.permissions.querySync({ name: 'net' }).state !== 'granted') throw 0 },
  other: () => process.getBuiltinModule('fs').readFileSync(FILE),
`

it('lets the player reach no file, program or network', async () => {
  const file = JSON.stringify(join(root, 'private.txt'))
  const turn = `Object.entries({${TRIES.replaceAll('FILE', file)}}).map(([name, reach]) => {
    try { reach(); return name + '-yes' } catch { return name + '-no' } }).join('.')`
  const youtube = await serveLocalYouTube({ script: playerScript(0, turn) })
  try {
    const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
    youtube.redirectTo(keep!.plugins)
    const program = (path: string) => ({ path: join(vendor, path), version: 'test' })
    const programs = {
      ytDlp: { ...program('yt-dlp/yt-dlp.exe'), keep: keep! },
      js: program('deno/deno.exe'),
      ffmpeg: program('ffmpeg/ffmpeg.exe'),
      ffprobe: program('ffmpeg/ffprobe.exe'),
    }
    const result = await readDetails(programs, 'https://www.youtube.com/watch?v=localvid_01').result
    if (result.status !== 'ok') throw new Error(JSON.stringify(result))
    const { formats } = JSON.parse(result.infoJson) as { formats: { url: string }[] }
    const answers = new Set(formats.map(({ url }) => new URL(url).searchParams.get('n')))
    expect([...answers]).toEqual([
      'compute-yes.file-no.write-no.program-no.surroundings-no.user-no.library-no.network-no.other-no',
    ])
  } finally {
    youtube.close()
  }
})
