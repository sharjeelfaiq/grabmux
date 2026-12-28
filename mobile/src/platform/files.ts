import { fromBase64, toBase64 } from '@shared/backend/common/base64'
import engine from '../../modules/grabmux-engine'

export const endOfData = (path: string): Promise<number> => engine.endOfData(path)

// Expo passes text to Kotlin, not bytes.
export const readBytes = async (path: string): Promise<Uint8Array> =>
  fromBase64(await engine.readBytes(path))
export const writeBytes = (path: string, bytes: Uint8Array): Promise<void> =>
  engine.writeBytes(path, toBase64(bytes))

export async function copyLargeFile(from: string, to: string, signal: AbortSignal): Promise<void> {
  if (!signal.aborted) await engine.copy(from, to)
  if (signal.aborted) throw new Error('The copy was stopped')
}
