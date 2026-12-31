import { FIRST_PRESETS } from '@shared/facts/video/preset'
import type {
  BackupWorkState,
  DeviceSounds,
  GrabmuxApi,
  HistoryList,
  KeptList,
  ListReply,
  SearchReply,
  QueueState,
  SettingsReply,
  SponsorReply,
  BelowMatch,
  TextMatch,
  KeptTextsState,
  VideoTextReply,
  Video,
} from '@shared/api'
import { rewordFailures } from '@shared/facts/problems/failures'
import { words } from '@shared/ui/common/words'
import { USUAL_NAMING } from '@shared/facts/files/naming'
import { USUAL_SPONSORS } from '@shared/facts/parts/sponsors'
import { AppRegistry } from 'react-native'

// The hash names the scene, for example #queue. Everything below is sample data. The query may name
// a folder with photos, 1.jpg and so on, which stand in for the pictures of the videos.
// The queue has queue+going, queue+wifi+going and queue+halted, and queue alone, where the others are paused. One in it has
// failed. A list is group or group+paused, and downloading+saved is what comes at the end.
const photos = new URLSearchParams(location.search).get('photos')
const photo = (id: string) => (photos ? `${photos}/${id}.jpg` : null)
const scene = location.hash.slice(1).split('+')
const is = (name: string) => scene.includes(name)

const SAID = is('urdu')
  ? 'یہ پل ہر سال بارش کے بعد دوبارہ بنایا جاتا ہے'
  : 'The river has been slower since they built the bridge.'

/** With "world", the titles of the sample videos are in other languages. */
const WORLD: Partial<Record<string, string>> = is('world')
  ? {
      'Riding the coast road at dawn': 'سحر کے وقت ساحل کی لمبی سڑک پر سواری',
      'The moon through a small telescope': 'القمر من خلال تلسكوب صغير في ليلة صافية',
      'How to teach an old cat new tricks': 'बूढ़ी बिल्ली को नई तरकीबें कैसे सिखाएँ',
      'What Hubble saw in one patch of sky': '哈勃望远镜在一小片天空中看到了什么',
      'A morning at the old temple': 'Lahore | پرانے باغ میں ایک صبح',
      'Building the Webb telescope': 'ویب دوربین کی تعمیر کی مکمل کہانی',
      'Coffee without a machine, three ways': 'बिना मशीन के कॉफ़ी बनाने के तीन तरीक़े',
      'Launch day, filmed from the beach': 'يوم الإطلاق كما صُوِّر من الشاطئ',
      'An unlisted test': '未公开的测试视频',
      'Space, the good parts': 'خلا کی بہترین ویڈیوز',
    }
  : {}
const named = (title: string): string => WORLD[title] ?? title

const settings: SettingsReply = {
  saveFolder: is('settings') ? 'content://tree/1' : 'Download/Grabmux',
  saveFolderFound: true,
  saveFolderIsUsual: !is('settings'),
  saveFolderDrive: null,
  defaultQuality: { kind: 'compatible' },
  presets: [...FIRST_PRESETS],
  defaultPreset: null,
  defaultContainer: 'mp4',
  noticeRead: !is('first'),
  storyNoticeRead: true,
  renewsItself: true,
  renewalOffered: true,
  aiApps: false,
  aiSavedVideos: false,
  showSubtitles: is('subtitles'),
  watchLanguage: is('urdu') ? 'Urdu' : 'English',
  subtitleSize: is('large') ? 'large' : 'normal',
  hiddenNoticeRead: false,
  windowZoom: 0,
  whenClosed: 'ask',
  theme: 'system',
  wallpaperColours: location.hash.includes('wallpaper-'),
  notifications: true,
  sounds: true,
  notificationSound: is('device') ? 'device/Argon' : 'two-lines',
  statusBar: true,
  sharePanel: true,
  copiedLinks: 'fill',
  onlyFreeConnection: false,
  proxy: is('proxy') ? 'own' : 'system',
  onlyIPv4: false,
  severalPieces: true,
  untestedSites: true,
  speedLimit: is('limited') ? 2 : null,
  fileDetails: true,
  chapters: true,
  soundCover: 'whole',
  videoCover: false,
  subtitleLanguages: is('files') ? ['en', 'hi'] : [],
  subtitleFormat: 'srt',
  embedSubtitles: false,
  keepTexts: !is('no-keeping'),
  ...USUAL_SPONSORS,
  ...(is('sponsors') && { sponsorParts: 'remove' }),
  ...USUAL_NAMING,
  ...(is('naming') && { fileName: 'channel', siteFolders: true, channelFolders: true }),
}

const quality = (resolution: number, label: string, estimatedBytes: number) => ({
  resolution,
  label,
  estimatedBytes,
})
const video: Video = {
  id: '9',
  title: named('Building the Webb telescope'),
  channel: 'NASA',
  durationSeconds: 217,
  hasPicture: true,
  thumbnailUrl: photo('9'),
  qualities: [
    quality(2160, '4K (2160p60)', 1.42e9),
    quality(1080, '1080p60', 3.1e8),
    quality(720, '720p', 1.6e8),
  ],
  isPartlyProtected: false,
  heldBack: null,
  chapters: [
    { title: 'Mirrors', startSeconds: 0, endSeconds: 47 },
    { title: 'Sunshield', startSeconds: 47, endSeconds: 112 },
    { title: 'Folding it', startSeconds: 112, endSeconds: 155 },
    { title: 'The journey', startSeconds: 155, endSeconds: 217 },
  ],
  compatible: quality(1080, '1080p', 2.9e8),
  audio: { estimatedBytes: 1.2e7 },
  audioM4a: { estimatedBytes: 1.2e7 },
  ownSounds: { opus: { estimatedBytes: 1.2e7 } },
  song: { title: 'Building the Webb telescope', artist: 'NASA', album: '' },
  versions: (
    [
      ['337', 2160, 'vp9', 60, true, 1_400_000_000],
      ['401', 2160, 'av1', 60, false, 1_100_000_000],
      ['299', 1080, 'h264', 60, false, 310_000_000],
      ['248', 1080, 'vp9', 30, false, 180_000_000],
      ['136', 720, 'h264', 30, false, 160_000_000],
    ] as const
  ).map(([id, resolution, codec, fps, isHdr, estimatedBytes]) => ({
    ...{ id, resolution, codec, fps, isHdr, estimatedBytes },
    fits: codec === 'h264' ? ['mov'] : ['webm'],
  })),
  sounds: [
    { id: 'en', name: 'English', kind: 'original', estimatedBytes: 9_800_000 },
    { id: 'de', name: 'German', kind: 'machine', estimatedBytes: 9_700_000 },
    { id: 'hi', name: 'Hindi', kind: 'dubbed', estimatedBytes: 9_600_000 },
  ],
  subtitles: [
    { id: 'en', name: 'English', isAutomatic: false },
    { id: 'ur', name: 'Urdu', isAutomatic: true },
  ],
  translations: ['German', 'Hindi', 'Tamil'].map((name) => ({
    ...{ id: name.slice(0, 2).toLowerCase(), name, isAutomatic: true, isTranslated: true },
  })),
}
const day = 86_400_000
const saved = (
  id: number,
  title: string,
  age: number,
  bytes: number | null = 7.2e7,
): HistoryList[number] => ({
  id,
  videoId: `${id}`,
  title: named(title),
  quality: { kind: 'compatible' },
  file: `content://downloads/${id}#${encodeURIComponent(`${title} [1080p].mp4`)}`,
  finishedAt: Date.now() - age,
  durationSeconds: 90 + id * 61,
  bytes,
})
const history = is('first')
  ? []
  : [
      // With "news" it comes after the app was opened.
      saved(1, 'Riding the coast road at dawn', is('news') ? -60_000 : 3_600_000),
      saved(2, 'The moon through a small telescope', day),
      saved(3, 'How to teach an old cat new tricks', day + 9_000_000, null),
      saved(4, 'What Hubble saw in one patch of sky', 2 * day),
      saved(5, 'A morning at the old temple', 3 * day),
      ...(is('long')
        ? [6, 7, 8, 9, 10].map((id) => ({
            ...saved(id, `Night sky ${id}`, id * day),
            videoId: `vimeo:${id}`,
          }))
        : []),
      ...(is('thousands')
        ? Array.from({ length: 2000 }, (_, index) => ({
            ...saved(20 + index, `Night sky ${index + 6}`, (index + 6) * day),
            videoId: `${(index % 9) + 1}`,
            durationSeconds: 95 + ((index * 37) % 900),
          }))
        : []),
    ]
      .map((item) =>
        item.id === 2 && is('stopped')
          ? { ...item, durationSeconds: 7205, place: { index: 0, seconds: 2412 } }
          : item,
      )
      .map((item) => (is('sorted') ? { ...item, collections: [(item.id % 2) + 1] } : item))
const queued = (id: number, title: string, state: QueueState['items'][number]['state']) =>
  ({
    id,
    videoId: `${id}`,
    title: named(title),
    quality: { kind: 'compatible' },
    state,
    failure: state === 'failed' ? 'private' : null,
    log: null,
    jobId: state === 'running' ? 'job' : null,
    missingSubtitles: [],
    isStarted: state === 'waiting' && is('going'),
    isHeldBack: false,
    notes: [],
    groupId: null,
  }) satisfies QueueState['items'][number]
const inGroup = (id: number, title: string, state: 'waiting' | 'running' | 'failed') => ({
  ...queued(id, title, state),
  groupId: 1,
  isStarted: !is('paused'),
})
const queue: QueueState = {
  items: is('group')
    ? [
        inGroup(9, 'Building the Webb telescope', is('paused') ? 'waiting' : 'running'),
        inGroup(4, 'What Hubble saw in one patch of sky', 'waiting'),
        inGroup(5, 'A morning at the old temple', 'waiting'),
        inGroup(8, 'An unlisted test', 'failed'),
        queued(6, 'Coffee without a machine, three ways', 'waiting'),
      ]
    : is('queue') || is('settings')
      ? [
          queued(1, 'Riding the coast road at dawn', 'done'),
          ...(is('halted') ? [] : [queued(9, 'Building the Webb telescope', 'running')]),
          queued(6, 'Coffee without a machine, three ways', 'waiting'),
          queued(7, 'Launch day, filmed from the beach', 'waiting'),
          queued(8, 'An unlisted test', 'failed'),
        ]
      : [],
  isRunning: is('queue') || is('settings') || (is('group') && !is('paused')),
  groups: is('group') ? [{ id: 1, name: named('Space, the good parts'), saved: 12 }] : [],
  hold: is('wifi')
    ? { message: 'This Wi-Fi costs data.', id: 6, bytes: 2.9e8, canAllow: true }
    : null,
  blocked: [],
  stop: is('halted')
    ? {
        failure: { kind: 'disk-full', log: null },
        message: 'The queue has stopped before its end.',
      }
    : null,
  ...(is('streams') && {
    planned: [
      {
        ...{ videoId: 'a', title: 'Falcon Heavy launch, live from the pad', isPremiere: false },
        ...{ startsAt: new Date().setHours(44, 30), phase: 'waiting' as const },
      },
      {
        ...{ videoId: 'b', title: 'A year on Mars, the film', isPremiere: true },
        ...{ startsAt: Date.now() - 15e5, phase: 'late' as const },
      },
      {
        ...{ videoId: 'c', title: 'Spacewalk with two astronauts', isPremiere: false },
        ...{ startsAt: Date.now() - 9e7, phase: 'over' as const, end: 'missed' as const },
      },
    ],
  }),
  ...((is('halted') || is('wifi')) && { isRunning: is('wifi') }),
  ...(is('cut-off') && {
    ...{ isRunning: false },
    cutOff: { at: new Date().setHours(4, 5), by: 'system' as const },
  }),
  ...(is('planned') && {
    ...{ isRunning: false },
    schedule: {
      startAt: new Date().setHours(26, 0),
      ...{ pauseAt: new Date().setHours(31, 0), staysAwake: false, phase: 'waiting' as const },
    },
  }),
}
const progress = {
  step: 'audio' as const,
  percent: 63.4,
  streamPercent: 45,
  bytesPerSecond: 6.2e6,
  secondsLeft: 47,
  ...(is('limited') && { speedLimit: 2 }),
  ...(is('unknown') && { percent: null, secondsLeft: null }),
  ...(is('lost') && { retry: { attempt: 2, of: 5 } }),
  ...(is('begun') && { percent: 3 }),
  ...(is('ends') && { percent: 97 }),
}

const marks = [0, 2, 4].map((id) => ({
  videoId: `${id}`,
  quality: { kind: 'best' },
  file: 'content://media/1#Webb%20looks%20back.mp4',
  finishedAt: Date.now(),
  bytes: id === 2 ? null : 2.1e8,
}))

const answers: Partial<Record<keyof GrabmuxApi, unknown>> = {
  getSettings: settings,
  setSettings: settings,
  getQueue: queue,
  getUnfinished: is('unfinished')
    ? [
        {
          id: 1,
          videoId: '10',
          title: 'First drive of the rover',
          quality: { kind: 'best' },
          bytes: 2.1e8,
        },
      ]
    : [],
  getHistory: history,
  getSavedSubtitles: [
    { id: 'inside:0', name: 'English' },
    { id: 'beside:ur', name: 'Urdu' },
  ],
  lookAtSounds: {
    device: ['Ariel', 'Argon', 'Carbon', 'Helium', 'Krypton', 'Neon', 'Radon', 'Titanium'],
    outside: is('outside') ? [{ sound: 'saved', name: 'Argon' }] : [],
    silence: is('silent') ? 'do-not-disturb' : null,
  } satisfies DeviceSounds,
  getSubtitleLines: [{ from: 0, to: 9999, text: SAID }],
  getNews: is('news') ? ['follow', 'statuses', 'collections'] : [],
  getHint: { id: 'follow', channel: 'NASA', link: 'https://a.b', videos: 3 },
  getCollections: is('sorted')
    ? [
        { id: 1, name: 'Astronomy' },
        { id: 2, name: 'For the weekend' },
        { id: 3, name: 'Recipes' },
        ...(is('many')
          ? ['Music for the car', 'Talks', 'Cats', 'Repairs', 'Language course', 'Old films']
          : []
        ).map((name, index) => ({ id: 4 + index, name })),
      ]
    : [],
  getRemembered: is('marks') ? marks : [],
  getFailed: is('unsaved')
    ? [
        {
          id: 1,
          videoId: 'F0000000001',
          title: 'A walk through the old harbour',
          quality: { kind: 'best' },
          failure: 'unavailable',
          log: null,
          failedAt: Date.now() - day,
        },
      ]
    : [],
  getProxy: {
    proxy: { address: 'http://proxy.example.com:8080', user: 'eva', hasPassword: true },
    problem: null,
  },
  testConnection: { isOk: true, text: 'It works.' },
  getDevices: [],
  getSession: { saved: ['youtube'], isAdded: false, problem: null },
  takeLink: null,
  takeLinkFile: { status: 'closed' },
  getAppUpdate: {
    installed: '1.0.0',
    update: is('update') ? '1.1.0' : null,
    progress: null,
    isReady: false,
    checkedAt: Date.now(),
    problem: null,
  },
  getEngines: {
    engines: [{ name: 'yt-dlp', installed: '2026.12.12', update: null, previous: '2026.11.30' }],
    channel: 'stable',
    isChecking: false,
    checkedAt: Date.now(),
    bytes: 3.1 * 1024 ** 2,
    renewed: [{ name: 'yt-dlp', version: '2026.12.12', at: Date.now(), isBad: false }],
    isOffered: false,
    problem: null,
  },
  getAbout: {
    version: '1.0.0',
    programs: [
      { name: 'yt-dlp', title: 'yt-dlp', version: '2026.12.12', licence: 'The Unlicense' },
      { name: 'python', title: 'Python', version: '3.14.11', licence: 'PSF License 2.0' },
      { name: 'quickjs', title: 'QuickJS', version: '2026-06-04', licence: 'MIT License' },
      { name: 'ffmpeg', title: 'FFmpeg', version: '9.1', licence: 'LGPL 2.1 or later' },
    ],
  },
}
answers.checkAppUpdate = answers.getAppUpdate
if (is('full')) {
  answers.checkSpace =
    'Not enough space: this needs about 9.1 GB, and 2.3 GB is free. Choose another folder or a lower quality.'
}
answers.openList = {
  status: 'ok',
  title: named('Space, the good parts'),
  owner: 'NASA',
  count: 40,
  isComplete: true,
  isCutOff: false,
  entries: Array.from({ length: 40 }, (_, index) => ({
    id: `${index}`,
    title: index % 8 === 3 ? null : history[index % 5]?.title,
    durationSeconds: index % 8 === 3 ? null : 90 + index * 61,
    thumbnailUrl: photo(`${(index % 5) + 1}`),
    problem: index % 8 === 3 ? 'unavailable' : null,
    list: null,
    channel: null,
    publishedOn: `${2026 - (index % 4)}-12-1${index % 10}`,
  })),
}
if (is('channel')) {
  const parts = answers.openList as Extract<ListReply, { status: 'ok' }>
  const entries = Array.from({ length: is('many') ? 5 : 1 }, () => parts.entries).flat()
  answers.openList = {
    ...parts,
    title: 'NASA',
    owner: null,
    count: null,
    entries: entries.map((entry, index) => ({
      ...entry,
      id: `${index}`,
      title: entry.title ?? 'A video',
      problem: index % 8 === 3 ? 'members-only' : null,
      list: is('lists') ? 'https://www.youtube.com/playlist?list=PLabcdefghijkl' : null,
    })),
  } satisfies ListReply
  answers.channelTabs = ['shorts', 'streams', 'playlists']
}
if (is('kept')) {
  const kept = {
    quality: { kind: 'best' },
    folder: 'NASA',
    lookedAt: Date.now() - 3e6,
    isGone: false,
    found: 0,
    follow: null,
    collection: null,
  } as const
  const follow = {
    every: 'day',
    at: '18:00',
    isPaused: false,
    waits: null,
    hasBegun: true,
  } as const
  const at = (path: string) => `https://www.youtube.com/${path}`
  answers.getKeptLists = [
    { ...kept, id: 1, link: at('@NASA/videos'), title: 'NASA', found: 3 },
    {
      ...kept,
      id: 2,
      link: at('@NASA/shorts'),
      title: 'NASA',
      follow: { ...follow, nextAt: Date.now() + 9e7 },
    },
    {
      ...kept,
      id: 3,
      link: at('playlist?list=PLabcdefghijkl'),
      title: 'Old lectures',
      isGone: true,
    },
  ] satisfies KeptList[]
  const list = answers.openList as Extract<ListReply, { status: 'ok' }>
  answers.showNew = {
    ...list,
    title: 'NASA',
    owner: null,
    count: 3,
    entries: list.entries.slice(0, 3),
  }
}
if (is('search')) {
  const { entries } = answers.openList as Extract<ListReply, { status: 'ok' }>
  const [first, second, ...others] = entries.map((entry) => ({ ...entry, channel: 'NASA' }))
  answers.search = {
    status: 'ok',
    entries: [
      { ...first!, problem: 'live', durationSeconds: null },
      { ...second!, list: 'https://www.youtube.com/playlist?list=PLabcdefghijkl' },
      ...others.filter(({ title }) => title).slice(0, 6),
    ],
  } satisfies SearchReply
}
globalThis.grabmux = new Proxy({} as GrabmuxApi, {
  get: (_target, name: keyof GrabmuxApi) => {
    if (name.startsWith('on')) return () => () => undefined
    if (name === 'getPicture')
      return ({ videoId }: { videoId: string }) => Promise.resolve(photo(videoId))
    return () => Promise.resolve(answers[name] ?? null)
  },
})
const said = [
  'The mirror of this telescope was too large for any rocket, so it had to be folded. It has eighteen parts, and each of them moves by itself.',
  'Behind it is a shield against the light of the sun. It is as large as a tennis court, and each of its five layers is thinner than a hair.',
  'After the launch it took two weeks until everything had unfolded. Nobody could have repaired it out there.',
  'Then the first pictures came. They show galaxies that are more than thirteen billion years old.',
]
answers.getText = is('none')
  ? { status: 'none' }
  : ({
      status: 'ok',
      text: {
        title: video.title,
        tracks: video.subtitles,
        track: video.subtitles[is('automatic') ? 1 : 0]!,
        paragraphs: said.map((text, index) => ({ seconds: index * 47.3, text })),
      },
    } satisfies VideoTextReply)
answers.getWordsBelow = is('below')
  ? 'The next large telescope of the world, and how it was folded.\n\nMore: https://example.org/telescopes\n\nدنیا کی سب سے بڑی دوربین\nاور اس کی کہانی'
  : ''
const place = (id: number, seconds: number, text: string) => ({
  ...{ id, seconds, text },
  at: { index: 0, seconds },
})
answers.findInTexts = is('said')
  ? ([
      {
        ...{ id: history[0]!.id, isAutomatic: false, more: 2 },
        places: [
          place(history[0]!.id, 95, said[0]!),
          place(history[0]!.id, 742, 'Nobody had ever folded a telescope like this one before.'),
          place(history[0]!.id, 4210, '…and that is why the next telescope will be larger…'),
        ],
      },
      {
        ...{ id: history[1]!.id, isAutomatic: true, more: 0 },
        places: [
          place(history[1]!.id, 31, 'you can see it with a small telescope from your garden'),
        ],
      },
    ] satisfies TextMatch[])
  : []
answers.findBelowVideos = is('said')
  ? ([
      { id: history[2]!.id, text: 'My telescope, and where I bought it. #stars #night' },
    ] satisfies BelowMatch[])
  : []
answers.getKeptTexts = {
  ...(is('no-texts') ? { videos: 0, bytes: 0 } : { videos: 312, bytes: 8.7e6 }),
  copy: { videos: 312, bytes: 7.4e6 },
  ...(is('no-older') ? { missing: 0, requests: 0 } : { missing: 41, requests: 82 }),
  adding: is('adding') ? { done: 12, all: 41 } : null,
  problem: null,
} satisfies KeptTextsState
answers.getBackupWork = {
  ...{ what: 'restore', step: is('copying') ? 'copying' : is('ended') ? 'done' : 'idle' },
  ...{ title: 'Kites', problem: null, folder: null, drive: null, lastAt: Date.now() - 9e8 },
  ...{ done: 2, all: 26, bytes: 4e8, total: 34e8, copied: 25, there: 0, gone: 0 },
  ...{ tooLarge: 0, refused: 1, unread: 0, missing: 3 },
} satisfies BackupWorkState
answers.findSponsors = {
  status: 'found',
  parts: [
    { kind: 'sponsor', start: 30, end: 75 },
    { kind: 'interaction', start: 200, end: 210 },
  ],
} satisfies SponsorReply
rewordFailures({})
words.thisDevice = 'phone'

const { App } = await import('../../src/app')
const { default: engine } = await import('./engine')
const { coloursFrom, useWallpaper } = await import('../../src/ui/colours')
const tones = engine.wallpaperTones()
useWallpaper.setState({ colours: tones && coloursFrom(tones) })
const { useAppStore } = await import('@shared/ui/app/app-store')
const { useVideoStore } = await import('@shared/ui/video/video-store')
const { useDownloadStore } = await import('@shared/ui/downloads/download-store')
const { useQueueStore } = await import('@shared/ui/queue/queue-store')
const { SETTINGS_GROUPS } = await import('@shared/ui/settings/settings-choices')
const { useStatusStore } = await import('../../src/features/statuses/status-store')
const { openStatus } = await import('../../src/features/statuses/open-status')
const { showText } = await import('../../src/features/app/text-store')
const { openExtra, showPart } = await import('../../src/features/app/place-store')

const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
for (const page of ['settings', 'sites', 'apps', 'about'] as const) {
  if (is(page)) useAppStore.setState({ page })
}
if (['queue', 'group', 'streams', 'planned', 'unfinished', 'kept', 'downloading'].some(is)) {
  showPart('downloading')
}
for (const extra of ['planned', 'unfinished', 'lists'] as const) {
  if (is(`only-${extra}`)) openExtra(extra)
}
if (is('find') || is('words') || is('said')) openExtra('search')
if (is('later')) {
  const { useScheduleStore } = await import('@shared/ui/queue/schedule-store')
  useScheduleStore.setState({ isOpen: true, pause: '07:00' })
}
if (is('functions')) {
  const { useGuideStore } = await import('@shared/ui/guide/guide-store')
  useGuideStore.getState().show('settings', is('open') ? 'follow' : undefined)
}
if (is('offer')) {
  const { useOfferStore } = await import('@shared/ui/engines/renewal-offer')
  useOfferStore.setState({ isOffered: true })
}
if (is('hint')) {
  const { useGuideStore } = await import('@shared/ui/guide/guide-store')
  await useGuideStore.getState().look()
}
if (is('backup')) {
  const { useBackupStore } = await import('@shared/ui/settings/backup-store')
  const opened = {
    status: 'ok',
    madeAt: Date.now() - 9e8,
    system: 'Windows',
    videos: 41,
    known: 3,
    collections: 2,
    texts: 38,
  } as const
  useBackupStore.setState({ opened: { ...opened, settings: { theme: 'dark' } } })
}
if (is('whole-line')) {
  // With "offered", "asked" or "found" behind it for the questions above the line.
  const { useWholeBackup } = await import('@shared/ui/settings/whole-backup-store')
  const { setHandOver, useHandOver } = await import('../../src/features/settings/hand-over-store')
  const counts = { ...{ step: 1, steps: 2, files: 199, done: 0, all: 251 }, isDrive: true }
  const place = { ids: [], skip: 0 }
  const asked = { ...counts, from: place, whole: [], next: place, isFromBefore: is('before') }
  const offer = {
    ...{ isDrive: !is('no-drive'), lastAt: Date.now() - 9e8, stepsFor: () => 2 },
    ...{ fresh: { files: 251, bytes: 12e9 }, earlier: { files: 40, bytes: 3e9 } },
  }
  const never = () => new Promise<never>(() => undefined)
  setHandOver({
    asked: () => (is('asked') ? asked : null),
    ...{ offer: () => Promise.resolve(offer), start: never, yes: never, no: never, stop: never },
  })
  useAppStore.getState().openSetting('Lists', 'Back up and restore')
  if (is('offered')) useHandOver.setState({ offer })
  if (is('found')) {
    const found = { madeAt: Date.now() - 9e8, badLists: 1, videos: 41, system: 'Windows' } as const
    const opened = { status: 'ok', here: 12, ready: 26, bytes: 34e8, missing: 3 } as const
    useWholeBackup.setState({ opened: { ...found, ...opened, listed: 0, changed: 2 } })
  }
}
for (const settingsGroup of SETTINGS_GROUPS) {
  if (is(settingsGroup.toLowerCase())) useAppStore.setState({ page: 'settings', settingsGroup })
}
if (is('texts-line')) useAppStore.getState().openSetting('Saving', 'Text of saved videos')
if (is('copy-line')) useAppStore.getState().openSetting('Lists', 'Move to another device')
if (is('said')) useVideoStore.getState().changeLink('telescope', true)
if (is('words') || is('search')) useVideoStore.getState().changeLink('mars rover', true)
if (is('search')) {
  const { useSearchStore } = await import('@shared/ui/search/search-store')
  await useSearchStore.getState().start('mars rover')
  if (is('ticked')) useSearchStore.getState().tick('4', true)
}
if (is('untested')) {
  useVideoStore.getState().changeLink('https://films.example/kites/red', true)
}
if (is('video'))
  useVideoStore.setState({ link, parts: [video.id], state: { status: 'ready', video } })
if (is('extras')) useVideoStore.setState({ extras: ['picture'] })
if (is('alone')) useVideoStore.setState({ isWithoutVideo: true })
if (is('texts')) useVideoStore.setState({ languages: ['en'], subtitleFormat: 'txt' })
if (is('flac')) useVideoStore.getState().chooseQuality({ kind: 'audio', format: 'flac' })
const live: Video = {
  ...{ id: 'twitch:nasa/live', title: 'Spacewalk outside the station', channel: 'NASA' },
  ...{ durationSeconds: null, isLive: true, hasPicture: true, thumbnailUrl: photo('9') },
  qualities: [quality(1080, '1080p60', 2.7e9), quality(720, '720p', 1.4e9)],
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  compatible: quality(1080, '1080p60', 2.7e9),
  ...{ audio: null, audioM4a: null },
}
if (is('live')) {
  const onTwitch = 'https://www.twitch.tv/nasa'
  useVideoStore.setState({
    link: onTwitch,
    parts: [live.id],
    state: { status: 'ready', video: live },
  })
}
if (is('beside')) useVideoStore.setState({ link: `${link}&list=PLabcdefghijkl` })
if (is('playlist')) {
  if (is('loading')) answers.openList = new Promise(() => undefined)
  useVideoStore.getState().changeLink('https://www.youtube.com/playlist?list=PLabcdefghijkl', true)
}
if (is('channel')) {
  useVideoStore
    .getState()
    .changeLink(`https://www.youtube.com/@NASA${is('lists') ? '/playlists' : ''}`, true)
}
if (is('send')) {
  const { useSendStore } = await import('@shared/ui/send/send-store')
  const { words } = await import('@shared/ui/common/words')
  Object.assign(words, { thisDevice: 'phone' })
  const state = {
    ...{
      step: 'code',
      address: null,
      digits: '482 913',
      device: is('connect') ? '192.168.1.20' : 'Desk',
      other: is('connect') ? null : 'pc',
      room: 12e9,
      note: null,
      sent: 1,
      received: 2,
      question: 1,
    },
    going: [{ title: 'Birds of prey', bytes: 48e6 }],
    coming: [
      { title: 'Spacewalk outside the station', bytes: 734e6 },
      { title: 'A year on Mars', bytes: 61e6 },
    ],
    moving: { title: 'A year on Mars', bytes: 22e6, total: 61e6, isComing: true },
    problem: is('failed')
      ? 'The other device does not answer. Use the same Wi-Fi on both, and allow Grabmux in the firewall of a PC.'
      : null,
  }
  const step = [
    'making',
    'code',
    'connect',
    'compare',
    'ask',
    'wait',
    'moving',
    'done',
    'failed',
  ].find(is)
  setTimeout(() => {
    useSendStore.getState().show([1], 'pc')
    if (step) useSendStore.setState({ state: { ...state, step } as never })
  }, 300)
}
if (is('sorted')) {
  const { useCollectionStore } = await import('@shared/ui/saved/collection-store')
  setTimeout(() => {
    const { showFor, showOne, showCollections } = useCollectionStore.getState()
    if (is('of')) showFor([{ ...saved(2, 'The moon through a small telescope', day) }])
    if (is('all')) showCollections()
    if (is('one')) showOne(1)
  }, 300)
}
if (is('thousands')) {
  // A finger scrolls, and then drags the handle to the middle.
  const touch = (view: Element, type: string, clientY: number) => {
    const at = { clientX: 390, clientY, pageX: 390, pageY: clientY }
    const touches = [new Touch({ identifier: 1, target: view, ...at })]
    const event = new TouchEvent(type, {
      ...{ bubbles: true, cancelable: true },
      ...{ touches: type === 'touchend' ? [] : touches, changedTouches: touches },
    })
    view.dispatchEvent(Object.assign(event, { pageY: clientY }))
  }
  const page = () => document.querySelector<HTMLElement>('[data-testid="page saved"]')!
  setTimeout(() => {
    // A browser lets it become as long as all of its videos.
    page().style.flex = 'none'
    page().style.height = `${innerHeight}px`
  }, 200)
  setTimeout(() => {
    // A browser never says that a finger has begun to scroll.
    type Part = { memoizedProps?: { onScrollBeginDrag?: () => void }; return?: Part }
    const [, first] = Object.entries(page()).find(([key]) => key.startsWith('__reactFiber'))!
    let part: Part | undefined = first as Part
    while (part && !part.memoizedProps?.onScrollBeginDrag) part = part.return
    part?.memoizedProps?.onScrollBeginDrag?.()
  }, 300)
  setTimeout(() => void (page().scrollTop = 60), 400)
  setTimeout(() => {
    const handle = document.querySelector('[data-testid="scroll-handle"]')
    // With "free", nobody drags it.
    if (!handle || is('free')) return
    const { top } = handle.getBoundingClientRect()
    touch(handle, 'touchstart', top + 24)
    for (let y = top + 40; y < 430; y += 40) touch(handle, 'touchmove', y)
  }, 600)
}
if (is('held')) {
  // A finger holds the last waiting video and moves up.
  setTimeout(() => {
    const row = [...document.querySelectorAll('[dir]')].find(
      ({ textContent }) => textContent === 'Launch day, filmed from the beach',
    )!
    const { left, top } = row.getBoundingClientRect()
    const touch = (type: string, by: number) => {
      const at = { clientX: left + 40, clientY: top + by, pageX: left + 40, pageY: top + by }
      const touches = [new Touch({ identifier: 1, target: row, ...at })]
      // A phone tells the place without being asked.
      const event = new TouchEvent(type, {
        ...{ bubbles: true, cancelable: true },
        ...{ touches, changedTouches: touches },
      })
      row.dispatchEvent(Object.assign(event, { pageY: at.pageY }))
    }
    touch('touchstart', 0)
    for (let i = 1; i < 9; i++) setTimeout(() => touch('touchmove', i * -8), 1200 + i * 16)
  }, 300)
}
// A finger has dragged one end of a part, or the line of a video or a sound, by so much of its width: "drag-end-0.4".
const drag = scene
  .find((name) => /^drag-(start|end|line)--?[\d.]+$/.test(name))
  ?.split(/-(.*?)-(.*)/)
if (drag) {
  setTimeout(() => {
    const ends = document.querySelectorAll('[data-testid="end"]')
    const line = document.querySelector('[aria-label="Position"]')
    const view = drag[1] === 'line' ? line! : ends[drag[1] === 'start' ? 0 : 1]!
    const { width } = (drag[1] === 'line' ? view : view.parentElement!).getBoundingClientRect()
    const { left, top } = view.getBoundingClientRect()
    const touch = (type: string, x: number) => {
      const at = { clientX: x, clientY: top + 24, pageX: x, pageY: top + 24 }
      const touches = [new Touch({ identifier: 1, target: view, ...at })]
      const how = { bubbles: true, cancelable: true, touches, changedTouches: touches }
      view.dispatchEvent(new TouchEvent(type, how))
    }
    touch('touchstart', left + 24)
    touch('touchmove', left + 24 + (Number(drag[2]) * width) / 2)
    touch('touchmove', left + 24 + Number(drag[2]) * width)
  }, 1500)
}
if (is('watched')) {
  const { useWatchStore } = await import('@shared/ui/watch/watch-store')
  const { useHistoryStore } = await import('@shared/ui/saved/history-store')
  setTimeout(() => {
    void useWatchStore.getState().open(useHistoryStore.getState().items![1]!)
    if (is('choose')) useWatchStore.getState().change({ areOptionsOpen: true })
    if (is('bare')) useWatchStore.getState().change({ isBare: true })
    if (is('silent')) useWatchStore.getState().change({ isPaused: true })
    if (is('filled')) useWatchStore.getState().change({ fills: true })
  }, 300)
}
if (is('removed') || is('asked')) {
  const { useUndoStore } = await import('@shared/ui/common/undo-store')
  const { useHistoryStore } = await import('@shared/ui/saved/history-store')
  setTimeout(() => {
    const { items, askToDelete } = useHistoryStore.getState()
    if (is('asked')) askToDelete(items!.slice(0, 1))
    else {
      const { title } = items![0]!
      useUndoStore
        .getState()
        .offer({ from: 'history', titles: [title], undo: () => Promise.resolve() })
    }
  }, 300)
}
if (is('picked')) {
  const { useChoiceStore } = await import('@shared/ui/saved/choice-store')
  const { useHistoryStore } = await import('@shared/ui/saved/history-store')
  setTimeout(() => {
    const keys = useHistoryStore.getState().items!.map(({ id }) => `saved-${id}` as const)
    useChoiceStore.getState().choose(keys.slice(0, is('mixed') ? 4 : 2))
  }, 300)
}
if (is('heard')) {
  const { hearNews, useListenStore } = await import('@shared/ui/listen/listen-store')
  setTimeout(() => {
    useListenStore.getState().open(saved(1, 'Riding the coast road at dawn', 3_600_000))
    const { list, showLarge } = useListenStore.getState()
    const [one] = list!
    if (is('several')) {
      useListenStore.setState({ list: [one!, { ...one!, key: 'b' }, { ...one!, key: 'c' }] })
    }
    hearNews({ key: one!.key, seconds: 62, all: 151, isPaused: is('silent') })
    if (is('large')) showLarge(true)
  }, 300)
  if (is('pulled')) {
    const { pullUp } = await import('../../src/features/listen/player-way')
    // The first step draws the large view below the edge, and the next one can move it.
    for (const [ms, by] of [
      [400, 20],
      [550, 330],
    ] as const)
      setTimeout(() => pullUp(by), ms)
  }
}
if (is('says')) {
  const { showTextOf, useVideoTextStore } = await import('@shared/ui/text/video-text-store')
  setTimeout(() => {
    if (is('video')) useVideoTextStore.getState().show({ videoId: video.id, title: video.title })
    else showTextOf({ ...saved(9, video.title, 0), quality: { kind: 'best' } })
    if (is('kite')) useVideoTextStore.getState().search('telescope')
  }, 300)
}
if (is('new') || is('change')) {
  const { useKeptStore } = await import('@shared/ui/lists/kept-store')
  setTimeout(() => {
    const [first] = useKeptStore.getState().lists
    if (!first) return
    if (is('new')) useVideoStore.getState().showNew(first)
    else useKeptStore.getState().change(first)
    if (is('follow')) useKeptStore.getState().chooseFollow({})
  }, 300)
}
if (is('many')) {
  const { useListStore } = await import('@shared/ui/lists/list-store')
  setTimeout(() => {
    useListStore.getState().tickAll(true)
    void useListStore.getState().save(true)
  }, 300)
}
/** Opens one step after the other, as in "video+options+subtitles". */
const presses = [
  'options',
  'preset',
  'subtitles',
  'sound',
  'part',
  'song',
  'type',
  'size',
  'extras',
  'line',
]
const wanted = scene.find((name) => name.startsWith('open-line-'))?.slice(10)
const NAMES: Record<string, string> = {
  line: wanted ?? '',
  ...{ sound: 'Language of the sound', song: 'Title and artist', type: 'File type' },
  ...{ size: 'Largest file size', extras: 'Extra files' },
}
presses
  .filter((name) => is(`open-${name}`) || (name === 'line' && wanted))
  .forEach((name, index) => {
    setTimeout(
      () => {
        const label =
          NAMES[name]?.replaceAll('_', ' ') ?? name.charAt(0).toUpperCase() + name.slice(1)
        ;[...document.querySelectorAll<HTMLElement>('[role="button"]')]
          .find((one) => (one.ariaLabel ?? one.textContent).startsWith(label))
          ?.click()
      },
      500 + index * 300,
    )
  })
// The three dots of something whose title begins like that. Electron takes no colon in the name of a scene.
const menu = scene
  .find((name) => name.startsWith('menu-'))
  ?.slice(5)
  .replaceAll('_', ' ')
if (menu) {
  const dots = `[role="button"][aria-label^="More: ${menu}"]`
  setTimeout(() => document.querySelector<HTMLElement>(dots)?.click(), 500)
}
// The list of a field whose name begins like that.
const field = scene
  .find((name) => name.startsWith('field-'))
  ?.slice(6)
  .replaceAll('_', ' ')
if (field) {
  const box = `[role="combobox"][aria-label^="${field}"]`
  setTimeout(() => document.querySelector<HTMLElement>(box)?.click(), 1000)
}
if (is('filter')) {
  const { useListStore } = await import('@shared/ui/lists/list-store')
  setTimeout(() => useListStore.getState().changeFilter({ words: 'the', period: '2025' }), 300)
}
if (is('loading') && !is('playlist'))
  useVideoStore.setState({ link, state: { status: 'loading' } as never })
// The answer comes while the panel waits for it.
if (is('answered')) {
  const failure = { kind: 'bot-check', signIn: 'none', log: 'a.log' }
  const state = is('refused') ? { status: 'failed', failure } : { status: 'ready', video }
  setTimeout(() => useVideoStore.setState({ parts: [video.id], state: state as never }), 1500)
}
if (is('rejected')) {
  const message = 'This is not a link to a YouTube video.'
  useVideoStore.setState({ link: 'hello', state: { status: 'rejected', message } as never })
}
if (is('several')) {
  useVideoStore.setState({
    state: {
      status: 'several',
      found: {
        links: [link, `${link}2`],
        refused: [{ text: 'https://example.com/video', message: 'This is not a Video link.' }],
        leftOut: 0,
        ...(is('file') && { file: { name: 'Birds of prey', repeated: 3 } }),
      },
    } as never,
  })
}
if (is('problem')) {
  const askedAt = is('earlier') ? { askedAt: Date.now() - 3e6, log: null } : { log: 'a.log' }
  const failure = { kind: is('age') ? 'age-check' : 'bot-check', signIn: 'none', ...askedAt }
  useVideoStore.setState({ link, state: { status: 'failed', failure } as never })
}
const choice = { quality: { kind: 'compatible' as const }, container: 'mp4', subtitles: undefined }
// "behind" is a download while another part is open.
if (is('downloading') || is('settings') || is('behind')) {
  useDownloadStore.setState({
    download: {
      status: 'running',
      jobId: 'job',
      video: is('recording') ? live : video,
      choice: is('subtitles') ? { ...choice, subtitles: { languages: ['en'] } } : choice,
      progress: is('recording')
        ? {
            step: 'recording',
            percent: null,
            recorded: { seconds: 3725, bytes: 1.5e9, waits: false },
          }
        : is('starting')
          ? null
          : progress,
      warnings: [],
      isStopping: false,
    } as never,
  })
}
if (is('saved')) {
  if (is('downloading')) showPart('downloading')
  useDownloadStore.setState({
    download: {
      status: 'finished',
      jobId: 'job',
      video,
      choice,
      file: is('missing') ? '' : saved(1, 'Riding the coast road at dawn', 0).file,
      bytes: 2.9e8,
    } as never,
  })
}
if (is('queue') || is('group'))
  useQueueStore.setState({ progress: { jobId: 'job', report: progress } as never })
if (is('statuses')) {
  const items = [1, 2, 4, 5, 6, 7, 8, 9].map((id) => ({
    uri: photo(`${id}`) ?? `${id}`,
    name: `${id}.jpg`,
    type: id % 3 === 1 ? 'video/mp4' : 'image/jpeg',
    changedAt: Date.now() - id * 3_600_000,
  }))
  const states = ['not-chosen', 'taken-back', 'missing'] as const
  const state = states.find(is)
  useStatusStore.setState({
    isOpen: true,
    apps: ['com.whatsapp', 'com.whatsapp.w4b'],
    found: state ? { state } : { state: 'found', items },
    ticked: is('ticked') ? [items[0]!.uri, items[2]!.uri] : [],
    note: is('ticked') ? null : 'Saved 1 file. It is under Saved.',
  })
  // The first one is a video, and the second one a photo.
  if (is('open')) openStatus(items[is('photo') ? 1 : 0]!)
}
if (is('text')) showText({ title: 'Log', text: 'Grabmux 1.0.0\nyt-dlp 2026.12.12\n\nReady.' })

/** The pages that stand in for the whole app: "alone-crash", "alone-damaged" and "alone-start". */
async function alonePage() {
  if (is('alone-start')) {
    const { StartProblem } = await import('../../src/features/app/start-problem')
    return () => <StartProblem reason="SQLITE_CANTOPEN: unable to open database file" />
  }
  if (is('alone-damaged')) {
    const { DamagedStart } = await import('../../src/features/problems/damaged-start')
    const copy = is('none') ? undefined : { file: '', madeAt: Date.now() - 3 * day, videos: 212 }
    return () => <DamagedStart copy={copy} begin={() => App} />
  }
  if (!is('alone-crash')) return null
  const { CrashGate } = await import('../../src/features/problems/crash-page')
  const Broken = (): never => {
    throw new Error('Made up')
  }
  return () => (
    <CrashGate>
      <Broken />
    </CrashGate>
  )
}
/** The panel for a shared link, above the app that shared it. */
async function sharedPage() {
  if (!is('shared')) return null
  await useAppStore.getState().loadSettings()
  const { OtherApp } = await import('./other-app')
  return () => <OtherApp {...{ video, link, is }} picture={photo('2')} />
}
const Alone = (await alonePage()) ?? (await sharedPage())
AppRegistry.registerComponent('app', () => Alone ?? App)
AppRegistry.runApplication('app', {
  rootTag: document.getElementById('root'),
  initialProps: {},
} as never)
