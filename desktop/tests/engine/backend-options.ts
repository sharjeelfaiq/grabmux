import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Sessions } from '@shared/backend/sign-in/sessions'
import { AppUpdates } from '@shared/backend/app/app-updates'
import type { BackendOptions } from '@shared/backend/backend'
import { Crashes } from '@shared/backend/problems/crashes'
import { DeviceStore } from '@shared/backend/database/devices'
import { FailedStore } from '@shared/backend/database/failed'
import { HistoryStore } from '@shared/backend/database/history'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { TextStore } from '@shared/backend/database/texts'
import { SettingsStore } from '@shared/backend/database/settings'
import { OwnConnection } from '@shared/backend/internet/own-connection'
import { openDatabase, textsIn } from '../../src/main/database/open-database'
import { PictureStore } from '@shared/backend/database/pictures'
import { OutageNotice } from '@shared/backend/problems/outage-notice'
import { SponsorBlock } from '@shared/backend/parts/sponsor-block'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { ListeningSide } from '@shared/backend/send/listening-side'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { engineInfo } from '../../src/main/engines/info'
import { UPDATABLE_ENGINES } from '../../src/main/engines/store'
import { Renewal } from '@shared/backend/engines/renewal'
import { EngineUpdates } from '@shared/backend/engines/updates'

const unused = () => Promise.reject(new Error('Not used in this test'))
const nothing = openDatabase(':memory:')
const updates = new EngineUpdates({
  engines: UPDATABLE_ENGINES,
  programs: unused,
  newest: unused,
  install: unused,
  previousVersions: unused,
  usePrevious: unused,
  useStable: unused,
})

/** Windows features that a backend test does not need. */
export const testOptions = {
  version: '1.2.3',
  appUpdates: new AppUpdates('1.2.3', unused),
  ownFolders: [],
  queue: new QueueStore(openDatabase(':memory:')),
  sendQueue: () => undefined,
  watchConnection: () => () => undefined,
  queuePauseMs: 0,
  keepAwake: () => undefined,
  notify: () => undefined,
  history: new HistoryStore(openDatabase(':memory:')),
  // A new one each time, because many tests download the same video.
  get texts() {
    return new TextStore(textsIn(':memory:'))
  },
  failed: new FailedStore(openDatabase(':memory:')),
  kept: new KeptListStore(openDatabase(':memory:')),
  pictures: new PictureStore(openDatabase(':memory:'), () => Promise.resolve(null)),
  connection: new OwnConnection(
    new SettingsStore(openDatabase(':memory:'), 'C:\\Videos'),
    { use: () => undefined, systemProxy: () => Promise.resolve(null), reach: unused },
    { write: unused, read: unused },
    'C:\\nowhere\\proxy.bin',
  ),
  sponsorBlock: new SponsorBlock({ fetch: unused }),
  fetchCover: () => Promise.resolve(null),
  applyTheme: () => undefined,
  saveText: unused,
  pickText: unused,
  deleteFile: unused,
  renameFile: unused,
  filesBeside: unused,
  readBeside: unused,
  // A new one each time, because many tests download the same video.
  get unfinished() {
    return new UnfinishedStore(openDatabase(':memory:'))
  },
  engines: engineInfo,
  crashes: new Crashes('C:\\nowhere\\crashes.jsonl', '1.2.3'),
  licenceFiles: {
    grabmux: 'grabmux.txt',
    'yt-dlp': 'yt-dlp.txt',
    deno: 'deno.txt',
    ffmpeg: 'ffmpeg.txt',
    packages: 'packages.txt',
    chromium: 'chromium.html',
  },
  updates,
  // Nobody has switched it on.
  renewal: new Renewal({ updates, settings: new SettingsStore(nothing, 'C:\\Videos') }),
  sessions: new Sessions(join(tmpdir(), 'grabmux-no-session'), { write: unused, read: unused }),
  sending: new ListeningSide(
    {
      history: new HistoryStore(nothing),
      pictures: new PictureStore(nothing, unused),
      settings: new SettingsStore(nothing, 'C:\\Videos'),
      texts: new TextStore(textsIn(':memory:')),
      devices: new DeviceStore(nothing),
      ...{ ownFolders: [], name: 'PC', kind: 'pc', sumOf: unused },
      ...{ keepAwake: () => undefined, changed: () => undefined },
    },
    unused,
  ),
  outage: new OutageNotice({
    system: 'windows',
    fetch: unused,
    database: openDatabase(':memory:'),
    version: '1.2.3',
    engine: unused,
  }),
  pickSessionFile: () => Promise.resolve(null),
  pickFolder: () => Promise.resolve(null),
  openFile: () => Promise.resolve(''),
  openPage: () => Promise.resolve(),
  askToOpen: () => Promise.resolve(false),
  showInFolder: () => undefined,
  takeLink: () => null,
  readNewCopy: () => Promise.resolve(null),
  readClipboard: () => Promise.resolve(''),
  writeClipboard: () => Promise.resolve(),
} satisfies Partial<BackendOptions>
