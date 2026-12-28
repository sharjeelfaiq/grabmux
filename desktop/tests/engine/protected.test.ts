import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { listQualities } from '@shared/backend/video/qualities'
import { readDetails } from '@shared/backend/video/read-details'
import { serveLocalVideo, type LocalVideo } from './local-video'

// The real yt-dlp with a local server. Nothing here is really encrypted: the streams are
// only marked as protected, and the test is that nobody asks the server for them.
const link = 'https://www.youtube.com/watch?v=localvid_01'
let root: string
const servers: LocalVideo[] = []
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-protected-'))
})
afterAll(() => {
  for (const { server } of servers) {
    server.close()
    server.closeAllConnections()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

type Format = Record<string, unknown> & { url: string }
async function serve(name: string, change: (formats: Format[]) => Format[]) {
  const local = await serveLocalVideo(join(root, name), (info) => {
    info['formats'] = change(info['formats'] as Format[])
  })
  servers.push(local)
  return local
}

it.each([true, 'maybe'] as const)(
  'saves the best unprotected quality and leaves the others alone: %s',
  async (has_drm) => {
    const local = await serve(`partly-${has_drm}`, (formats) => {
      const url = new URL('/protected.mp4', formats[0]!.url).href
      const better = { ...formats.at(-1)!, format_id: '401', width: 3840, height: 2160 }
      return [...formats, { ...better, url, has_drm }]
    })
    const read = await readDetails(local.programs, link).result
    if (read.status !== 'ok') throw new Error(JSON.stringify(read))
    const { details, infoJson } = read
    expect(details.isPartlyProtected).toBe(true)
    const resolutions = listQualities(details).map(({ resolution }) => resolution)
    expect(resolutions).toEqual([180])

    const saveFolder = mkdtempSync(join(root, 'saved-'))
    const settings = downloadSettings({ kind: 'best' }, resolutions)
    const { programs } = local
    const request = { programs, infoJson, video: details, saveFolder, settings }
    expect(await downloadVideo(request).result).toMatchObject({ status: 'saved' })
    expect(readdirSync(saveFolder)).toEqual(['Local clip [localvid_01].mkv'])
    expect(local.requests).toContain('vp9.webm')
    expect(local.requests).not.toContain('protected.mp4')
  },
)

it('explains a video that is protected completely', async () => {
  const local = await serve('fully', (formats) => [
    ...formats.map((format) => ({ ...format, has_drm: true })),
    // YouTube's preview pictures are never protected.
    { ...formats[0]!, format_id: 'sb0', ext: 'mhtml', vcodec: 'none', acodec: 'none' },
  ])
  const read = await readDetails(local.programs, link).result
  if (read.status !== 'failed') throw new Error(JSON.stringify(read))
  expect(classifyFailure(read.output)).toBe('drm')
  expect(local.requests).toEqual([])
})
