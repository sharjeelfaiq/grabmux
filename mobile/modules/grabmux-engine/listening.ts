import type { SoundNews } from '@shared/ui/listen/listen-store'
import { requireNativeModule, type NativeModule } from 'expo'

type Events = {
  /** Each second while it plays, and at each change. */
  onSound: (event: SoundNews) => void
  /** The file is missing, or this phone cannot play it. */
  onBroken: (event: { key: string }) => void
  /** Android ended the player, some time after a pause. */
  onEnd: () => void
}
export interface SoundFile {
  key: string
  title: string
  address: string
}

declare class GrabmuxListening extends NativeModule<Events> {
  /** Plays these one after the other, also with the screen off. */
  open(files: SoundFile[], at: number, seconds: number): Promise<void>
  /** Puts these around the one that plays, which goes on. */
  arrange(files: SoundFile[]): Promise<void>
  show(at: number): Promise<void>
  play(): Promise<void>
  pause(): Promise<void>
  seek(seconds: number): Promise<void>
  setSpeed(speed: number): Promise<void>
  /** Pauses after this time, or when the file ends. */
  setSleep(minutes: number | null, atEnd: boolean): Promise<void>
  /** For the lock screen, as Base64. */
  setPicture(key: string, picture: string): Promise<void>
  close(): Promise<void>
}

export default requireNativeModule<GrabmuxListening>('GrabmuxListening')
