import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { Job } from '@shared/backend/downloads/job'
import { noteRecording, readRecording } from '@shared/backend/live/recordings'

it('keeps the words below a stream for a recording that is saved later, and no address of it', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'grabmux-recording-'))
  const job = {
    details: { id: 'live_000001', title: 'Kites', isLive: true },
    settings: { args: [] },
    saveFolder: 'C:\\Videos',
    infoJson: JSON.stringify({ description: 'In the wind', url: 'https://example.org/secret' }),
  }
  await noteRecording(folder, job as unknown as Job)
  expect(readFileSync(join(folder, 'recording.json'), 'utf8')).not.toContain('secret')
  expect((await readRecording(folder))?.infoJson).toBe('{"description":"In the wind"}')
  rmSync(folder, { recursive: true })
})
