import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SessionStore } from '../../src/main/session/session-store'
import { AppUpdates } from '../../src/main/app-updates'
import type { BackendOptions } from '../../src/main/backend/backend'
import { HistoryStore } from '../../src/main/database/history'
import { openDatabase } from '../../src/main/database/open-database'
import { PictureStore } from '../../src/main/database/pictures'
import { UnfinishedStore } from '../../src/main/database/unfinished'
import { QueueStore } from '../../src/main/queue/queue-store'
import { EngineUpdates } from '../../src/main/engines/updates'

const unused = () => Promise.reject(new Error('Not used in this test'))

/** Windows features that a backend test does not need. */
export const testOptions = {
  version: '1.2.3',
  appUpdates: new AppUpdates('1.2.3', unused),
  ownFolders: [],
  queue: new QueueStore(openDatabase(':memory:')),
  sendQueue: () => undefined,
  keepAwake: () => undefined,
  notify: () => undefined,
  history: new HistoryStore(openDatabase(':memory:')),
  pictures: new PictureStore(openDatabase(':memory:'), () => Promise.resolve(null)),
  applyTheme: () => undefined,
  // A new one each time, because many tests download the same video.
  get unfinished() {
    return new UnfinishedStore(openDatabase(':memory:'))
  },
  licenceFiles: {
    grabmux: 'grabmux.txt',
    'yt-dlp': 'yt-dlp.txt',
    deno: 'deno.txt',
    ffmpeg: 'ffmpeg.txt',
    packages: 'packages.txt',
    chromium: 'chromium.html',
  },
  updates: new EngineUpdates({
    programs: unused,
    fetch: unused,
    install: unused,
    previousVersions: unused,
    usePrevious: unused,
  }),
  session: new SessionStore(join(tmpdir(), 'grabmux-no-session'), {
    encrypt: unused,
    decrypt: unused,
  }),
  pickSessionFile: () => Promise.resolve(null),
  pickFolder: () => Promise.resolve(null),
  openFile: () => Promise.resolve(''),
  openPage: () => Promise.resolve(),
  showInFolder: () => undefined,
  takeLink: () => null,
  readClipboard: () => Promise.resolve(''),
  writeClipboard: () => Promise.resolve(),
} satisfies Partial<BackendOptions>
