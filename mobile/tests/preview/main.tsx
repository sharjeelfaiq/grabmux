import type { GrabmuxApi, HistoryList, QueueState, SettingsReply, Video } from '@shared/api'
import { rewordFailures } from '@shared/failures'
import { AppRegistry } from 'react-native'

// The hash names the scene, for example #queue. Everything below is sample data.
const scene = location.hash.slice(1).split('+')
const is = (name: string) => scene.includes(name)

const settings: SettingsReply = {
  saveFolder: is('settings') ? 'content://tree/1' : 'Download/Grabmux',
  saveFolderFound: true,
  defaultQuality: { kind: 'compatible' },
  defaultContainer: 'mp4',
  noticeRead: !is('first'),
  storyNoticeRead: true,
  theme: 'system',
  notifications: true,
  copiedLinks: 'fill',
  onlyFreeConnection: false,
  fileDetails: true,
  chapters: true,
  soundCover: 'whole',
  videoCover: false,
}

const quality = (resolution: number, label: string, estimatedBytes: number) => ({
  resolution,
  label,
  estimatedBytes,
})
const video: Video = {
  id: 'a',
  title: 'Apollo 11 landing site from orbit, a guided tour in 4K',
  channel: 'NASA',
  durationSeconds: 754,
  hasPicture: true,
  thumbnailUrl: null,
  qualities: [
    quality(2160, '4K (2160p60)', 1.42e9),
    quality(1080, '1080p60', 3.1e8),
    quality(720, '720p', 1.6e8),
  ],
  isPartlyProtected: false,
  heldBack: null,
  chapters: 12,
  compatible: quality(1080, '1080p', 2.9e8),
  audio: { estimatedBytes: 1.2e7 },
  audioM4a: { estimatedBytes: 1.2e7 },
  subtitles: [
    { id: 'en', language: 'English', isAutomatic: false },
    { id: 'ur', language: 'Urdu', isAutomatic: true },
  ] as unknown as Video['subtitles'],
}
const day = 86_400_000
const saved = (id: number, title: string, age: number, isMissing = false): HistoryList[number] => ({
  id,
  videoId: `${id}`,
  title,
  quality: { kind: 'compatible' },
  file: `content://downloads/${id}#${encodeURIComponent(`${title} [1080p].mp4`)}`,
  finishedAt: Date.now() - age,
  isMissing,
})
const history = is('first')
  ? []
  : [
      saved(1, 'How the James Webb telescope unfolds', 3_600_000),
      saved(2, 'Building the SLS rocket', day),
      saved(3, 'A walk around the space station', day + 9_000_000, true),
    ]
const queued = (id: number, title: string, state: QueueState['items'][number]['state']) =>
  ({
    id,
    videoId: `${id}`,
    title,
    quality: { kind: 'compatible' },
    state,
    failure: state === 'failed' ? 'private' : null,
    log: null,
    jobId: state === 'running' ? 'job' : null,
    missingSubtitles: [],
    isStarted: false,
    isHeldBack: false,
    notes: [],
  }) satisfies QueueState['items'][number]
const queue: QueueState = {
  items:
    is('queue') || is('settings')
      ? [
          queued(1, 'Building the SLS rocket', 'done'),
          queued(2, 'Apollo 11 landing site from orbit, a guided tour in 4K', 'running'),
          queued(3, 'A walk around the space station', 'waiting'),
          queued(4, 'Parker Solar Probe touches the Sun', 'waiting'),
          queued(5, 'An unlisted test', 'failed'),
        ]
      : [],
  isRunning: is('queue') || is('settings'),
  hold: null,
  blocked: [],
  stop: null,
}
const progress = {
  step: 'audio' as const,
  percent: 63.4,
  streamPercent: 45,
  bytesPerSecond: 6.2e6,
  secondsLeft: 47,
}

const answers: Partial<Record<keyof GrabmuxApi, unknown>> = {
  getSettings: settings,
  setSettings: settings,
  getQueue: queue,
  getUnfinished: is('unfinished')
    ? [{ id: 1, videoId: 'x', title: 'Rover selfie', quality: { kind: 'best' }, bytes: 2.1e8 }]
    : [],
  getHistory: history,
  getPicture: null,
  takeLink: null,
  getSession: { isSaved: true, isAdded: false, problem: null },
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
globalThis.grabmux = new Proxy({} as GrabmuxApi, {
  get: (_target, name: keyof GrabmuxApi) =>
    name.startsWith('on') ? () => () => undefined : () => Promise.resolve(answers[name] ?? null),
})
rewordFailures({})

const { App } = await import('../../src/app')
const { useAppStore } = await import('@shared/ui/app-store')
const { useVideoStore } = await import('@shared/ui/video-store')
const { useDownloadStore } = await import('@shared/ui/download-store')
const { useQueueStore } = await import('@shared/ui/queue-store')
const { showText } = await import('../../src/store/text-store')

const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
for (const page of ['queue', 'history', 'settings', 'about'] as const) {
  if (is(page)) useAppStore.setState({ page })
}
if (is('video')) useVideoStore.setState({ link, state: { status: 'ready', video } })
if (is('loading')) useVideoStore.setState({ link, state: { status: 'loading' } as never })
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
      },
    } as never,
  })
}
if (is('problem')) {
  const failure = { kind: 'bot-check', log: 'a.log', signIn: 'none' }
  useVideoStore.setState({ link, state: { status: 'failed', failure } as never })
}
const choice = { quality: { kind: 'compatible' as const }, container: 'mp4', subtitles: undefined }
if (is('downloading') || is('settings')) {
  useDownloadStore.setState({
    download: {
      status: 'running',
      jobId: 'job',
      video,
      choice: is('subtitles') ? { ...choice, subtitles: { languages: ['en'] } } : choice,
      progress,
      warnings: [],
      isStopping: false,
    } as never,
  })
}
if (is('saved')) {
  useDownloadStore.setState({
    download: {
      status: 'finished',
      jobId: 'job',
      video,
      choice,
      file: saved(9, 'Apollo 11 landing site from orbit', 0).file,
      bytes: 2.9e8,
    } as never,
  })
}
if (is('queue')) useQueueStore.setState({ progress: { jobId: 'job', report: progress } as never })
if (is('text')) showText({ title: 'Log', text: 'Grabmux 1.0.0\nyt-dlp 2026.12.12\n\nReady.' })

AppRegistry.registerComponent('app', () => App)
AppRegistry.runApplication('app', {
  rootTag: document.getElementById('root'),
  initialProps: {},
} as never)
