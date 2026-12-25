import engine from '../../modules/grabmux-engine'

export const endOfData = (path: string): Promise<number> => engine.endOfData(path)

export async function copyLargeFile(from: string, to: string, signal: AbortSignal): Promise<void> {
  if (!signal.aborted) await engine.copy(from, to)
  if (signal.aborted) throw new Error('The copy was stopped')
}
