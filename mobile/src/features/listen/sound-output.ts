import {
  hearEnd,
  hearNews,
  hearProblem,
  useListenStore,
  type SoundOutput,
} from '@shared/ui/listen/listen-store'
import { loadPicture } from '@shared/ui/common/picture'
import type { Watched } from '@shared/ui/watch/watch-store'
import listening, { type SoundFile } from '../../../modules/grabmux-engine/listening'
import { savedFile } from '../../platform/saving'

const fileOf = ({ key, title, file }: Watched): SoundFile => ({
  ...{ key, title, address: savedFile(file).address },
})
/** What went wrong is told by the player itself. */
const tell = (work: Promise<void>) => void work.catch(() => undefined)

/** The player of the phone, which Android keeps going behind other apps. */
export const soundOutput: SoundOutput = {
  open: (files, at, seconds) => tell(listening.open(files.map(fileOf), at, seconds)),
  arrange: (files) => tell(listening.arrange(files.map(fileOf))),
  show: (at) => tell(listening.show(at)),
  play: () => tell(listening.play()),
  pause: () => tell(listening.pause()),
  seek: (seconds) => tell(listening.seek(seconds)),
  setSpeed: (speed) => tell(listening.setSpeed(speed)),
  setSleep: (sleep) =>
    tell(listening.setSleep(typeof sleep === 'number' ? sleep : null, sleep === 'end')),
  close: () => tell(listening.close()),
}

/** Answers with a function that stops listening to the player. */
export function followPlayer(): () => void {
  const parts = [
    listening.addListener('onSound', hearNews),
    listening.addListener('onBroken', ({ key }) => void hearProblem(key)),
    listening.addListener('onEnd', hearEnd),
  ]
  const stop = useListenStore.subscribe(({ list, at }, before) => {
    const now = list?.[at]
    if (now && now.key !== before.list?.[before.at]?.key) void showPicture(now)
  })
  return () => {
    stop()
    for (const part of parts) part.remove()
  }
}

/** On the lock screen, for a file without a cover of its own. */
async function showPicture({ key, item }: Watched): Promise<void> {
  const [, picture] = (await loadPicture(item.videoId))?.split('base64,') ?? []
  if (picture) tell(listening.setPicture(key, picture))
}
