import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { EngineStore } from '@/backend/engine-store'
import { phone } from './native/engine'

/** Files in place of the programs, for tests in which shared/tests/made-up-programs.ts answers. */
const folder = join(phone.root, 'made-up')

const program = (name: string) => ({ path: join(folder, name), version: '1' })
export const madeUp = {
  ytDlp: program('yt-dlp'),
  js: program('qjs'),
  ffmpeg: program('ffmpeg'),
  ffprobe: program('ffprobe'),
}

/** The app finds these programs instead of its own. */
export function useMadeUpEngine() {
  mkdirSync(folder, { recursive: true })
  for (const { path } of Object.values(madeUp)) writeFileSync(path, basename(path))
  return jest.spyOn(EngineStore.prototype, 'prepare').mockResolvedValue(madeUp)
}
