import { spawn, type ChildProcess } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join } from 'node:path'
import { createInterface } from 'node:readline'
import type { DeviceSounds } from '@shared/messages/sounds'
import type { NoticeVideo, SignState, WorkFacts } from '../../modules/grabmux-engine/notices'
import type { Tones } from '../../modules/grabmux-engine/tones'
import { statusEngine } from './statuses'

// The native part of the app for tests on this computer. Files and programs are real ones:
// scripts/engine/build.sh host makes the programs. Android itself is played by "phone".

const root = fs.mkdtempSync(join(tmpdir(), 'grabmux-phone-'))
const events = new EventEmitter()
const running = new Map<number, ChildProcess>()
const host = join(__dirname, '../../engine/host')

export const NO_SOUNDS: DeviceSounds = { device: [], outside: [], silence: null }

/** What the phone has and does, for tests to look at and to change. */
export const phone = {
  root,
  downloads: join(root, 'Download'),
  /** Chosen folders by address. */
  folders: new Map<string, { path: string; name: string; freeBytes: number | null }>(),
  freeBytes: 50e9,
  notices: [] as {
    title: string
    body: string
    page: string
    sound: string | null
    video: NoticeVideo | null
  }[],
  /** Those without a notification, because the app was in front. */
  sounds: [] as string[],
  deviceSounds: NO_SOUNDS,
  /** What its notifications have now. */
  appliedSound: null as string | null,
  /** The light taps that a hand would feel. */
  felt: [] as string[],
  isInNoticeSettings: false,
  signState: 'missing' as SignState,
  isInSignSettings: false,
  /** What Android makes of it, or null as before Android 12. */
  wallpaper: null as Tones | null,
  alarmSound: null as string | null,
  /** Whether the connection costs data. Told only while the app watches it. */
  connection: 'free' as 'free' | 'costs-data' | 'none',
  isWatchingConnection: false,
  isWatchingHeadphones: false,
  connect(connection: 'free' | 'costs-data' | 'none') {
    phone.connection = connection
    if (phone.isWatchingConnection) events.emit('onConnection', { connection })
  },
  work: [] as WorkFacts[],
  /** What the notification of the work shows beside its words. */
  workPicture: null as string | null,
  isWorking: false,
  alarmAt: null as number | null,
  reminder: null as { at: number; title: string } | null,
  /** The notification about what Grabmux waits for. */
  waiting: null as string | null,
  /** Which way the app goes to the internet, and what a site answers. */
  way: null as object | null,
  reached: 'yes' as 'yes' | 'no' | 'proxy-login',
  isWoken: false,
  lastEnd: null as { at: number; by: 'system' | 'crash' | 'unknown' } | null,
  canStartOnTime: true,
  has24Hours: false,
  opened: [] as string[],
  shared: [] as string[],
  picks: [] as (string | null)[],
  texts: [] as { name: string; text: string }[],
  /** What another app copied, and Grabmux has not read. */
  copied: null as string | null,
  opener: null as { text?: string; page?: string } | null,
  /** The words of the lines that belong to the icon, and the one that was pressed. */
  shortcuts: {} as Record<string, string>,
  pressed: null as string | null,
  hasFocus: true,
  /** The text of the panel above another app, and what the whole app was opened with from there. */
  share: null as string | null,
  /** The number of the panel that was opened last. */
  shareOrder: 1,
  openedFromShare: null as string | null,
  /** Android takes a moment to bring the whole app to the front. */
  untilAppIsInFront: Promise.resolve(),
  wantsSharePanel: true,
  downloadsFromWeb: new Map<string, Buffer>(),
  installed: [] as string[],
  /** What is in the files of other apps, by their addresses. Otherwise the address itself. */
  sharedTexts: new Map<string, string>(),
  /** Why no file can be saved. */
  savingFails: null as string | null,
  hasEngine: fs.existsSync(join(host, 'libgrabmux_ffmpeg.so')),
  send: (event: string, message?: unknown) => events.emit(event, message),
  /** Android has ended the app, so nobody listens any more. */
  endApp: () => void events.removeAllListeners(),
  /** Where a saved file is on this computer. */
  pathOf: (uri: string): string => saved.get(uri) ?? uri,
}

const fail = (code: string, path: string) => new Error(`${code} (${path})`)
const saved = new Map<string, string>()

function pathsOf() {
  const bin = join(root, 'files/engine/bin')
  fs.mkdirSync(bin, { recursive: true })
  for (const name of ['ffmpeg', 'ffprobe', 'qjs']) {
    if (!fs.existsSync(join(bin, name)) && phone.hasEngine) {
      fs.symlinkSync(join(host, `libgrabmux_${name}.so`), join(bin, name))
    }
  }
  const ytDlp = join(root, 'files/engine/yt-dlp')
  const own = join(host, '../assets/common/yt-dlp')
  return { bin, ytDlp, own }
}

const environment = () =>
  ({
    PATH: pathsOf().bin,
    LD_LIBRARY_PATH: host,
    HOME: root,
    PYTHONUNBUFFERED: '1',
  }) as unknown as NodeJS.ProcessEnv

const engine = {
  addListener(event: string, listener: (...message: unknown[]) => void) {
    events.on(event, listener)
    return { remove: () => void events.off(event, listener) }
  },
  prepare(repair: boolean) {
    const { bin, ytDlp, own } = pathsOf()
    if (fs.existsSync(own) && (repair || !fs.existsSync(ytDlp))) fs.copyFileSync(own, ytDlp)
    return Promise.resolve({
      python: '/usr/bin/python3',
      ytDlp,
      qjs: join(bin, 'qjs'),
      ffmpeg: join(bin, 'ffmpeg'),
      ffprobe: join(bin, 'ffprobe'),
    })
  },
  start(
    id: number,
    program: string,
    args: readonly string[],
    folder: string | null,
    env: Record<string, string>,
    input: string | null = null,
  ) {
    const child = spawn(program, args, {
      cwd: folder ?? undefined,
      detached: true,
      stdio: [input ? fs.openSync(saved.get(input)!, 'r') : 'ignore', 'pipe', 'pipe'],
      env: { ...environment(), ...env },
    })
    running.set(id, child)
    for (const source of ['stdout', 'stderr'] as const) {
      createInterface({ input: child[source]!, crlfDelay: Infinity }).on('line', (line) =>
        events.emit('onOutput', { id, source, lines: [line] }),
      )
    }
    child.once('close', (code) => {
      running.delete(id)
      // The last lines come first, as on the phone.
      setImmediate(() => events.emit('onExit', { id, code: code ?? 137 }))
    })
    return new Promise<void>((done, reject) => {
      child.once('spawn', done)
      child.once('error', reject)
    })
  },
  stop(id: number) {
    const child = running.get(id)
    try {
      if (child?.pid) process.kill(-child.pid, 'SIGKILL')
    } catch {
      // It has just ended by itself.
    }
    return Promise.resolve()
  },
  listPrograms: () => Promise.resolve([...running.values()].map(({ spawnfile }) => spawnfile)),

  folders() {
    for (const name of ['files', 'cache', 'work']) {
      fs.mkdirSync(join(root, name), { recursive: true })
    }
    return { files: join(root, 'files'), cache: join(root, 'cache'), work: join(root, 'work') }
  },
  newId: () => randomUUID(),
  stat(path: string) {
    const found = fs.statSync(path, { throwIfNoEntry: false })
    return Promise.resolve(
      found
        ? { size: found.size, isFile: found.isFile(), isFolder: found.isDirectory(), changedAt: 0 }
        : null,
    )
  },
  list: async (path: string) => fs.readdirSync(path).sort(),
  readText: async (path: string) => fs.readFileSync(path, 'utf8'),
  writeText: async (path: string, text: string, append: boolean) =>
    fs.writeFileSync(path, text, { flag: append ? 'a' : 'w' }),
  readBytes: async (path: string) => fs.readFileSync(path, 'base64'),
  writeBytes: async (path: string, base64: string) =>
    fs.writeFileSync(path, Buffer.from(base64, 'base64')),
  makeFolder: async (path: string) => void fs.mkdirSync(path, { recursive: true }),
  move: async (from: string, to: string) => fs.renameSync(from, to),
  copy: async (from: string, to: string) => fs.copyFileSync(from, to),
  remove: async (path: string) => fs.rmSync(path, { recursive: true, force: true }),
  sizeNow: (path: string) => fs.statSync(path, { throwIfNoEntry: false })?.size ?? null,
  freeNow: () => phone.freeBytes,
  moveNow: (from: string, to: string) => fs.renameSync(from, to),
  copyNow: (from: string, to: string) => fs.copyFileSync(from, to),
  removeNow: (path: string) => fs.rmSync(path, { force: true }),
  cut: async (path: string, bytes: number) => fs.truncateSync(path, bytes),
  freeBytes: () => Promise.resolve(phone.freeBytes),
  sha256: async (path: string) => createHash('sha256').update(fs.readFileSync(path)).digest('hex'),
  sha256OfText: async (text: string) => createHash('sha256').update(text).digest('hex'),
  endOfData: async (path: string) => fs.readFileSync(path).findLastIndex((byte) => byte !== 0) + 1,
  readAsset: async (name: string) => fs.readFileSync(join(__dirname, '../../engine', name), 'utf8'),
  copyAsset: async (name: string, target: string) =>
    fs.copyFileSync(join(__dirname, '../../assets/self-test', name), target),

  writeSecret: async (path: string, text: string) =>
    fs.writeFileSync(path, Buffer.from(text).toString('base64')),
  readSecret: async (path: string) =>
    Buffer.from(fs.readFileSync(path, 'utf8'), 'base64').toString(),

  ...statusEngine,
  saveStatus: async (source: string, folder: string | null, name: string) => {
    if (!fs.existsSync(source)) throw new Error('ENOENT: the status is gone')
    return engine.saveVideo(source, folder, null, name)
  },
  async saveVideo(source: string, folder: string | null, inside: string | null, name: string) {
    if (phone.savingFails) throw new Error(phone.savingFails)
    const chosen = folder ? phone.folders.get(folder)?.path : join(phone.downloads, 'Grabmux')
    if (!chosen) throw fail('EACCES', folder ?? '')
    const target = join(chosen, inside ?? '')
    fs.mkdirSync(target, { recursive: true })
    const [stem, ending] = [basename(name, extname(name)), extname(name)]
    let file = join(target, name)
    for (let i = 1; fs.existsSync(file); i++) file = join(target, `${stem} (${i})${ending}`)
    fs.copyFileSync(source, file)
    const uri = folder
      ? `${folder}/document/${saved.size + 1}`
      : `content://media/external/downloads/${saved.size + 1}`
    saved.set(uri, file)
    return { uri, name: basename(file) }
  },
  setFileDate: async (uri: string, date: number) => {
    // Android changes the date only in Downloads.
    if (!uri.startsWith('content://media/')) return false
    fs.utimesSync(saved.get(uri)!, date / 1000, date / 1000)
    return true
  },
  takeBack: async (uri: string) => {
    fs.rmSync(saved.get(uri)!)
    return saved.delete(uri)
  },
  async savedBytes(uri: string) {
    const file = saved.get(uri)
    return file && fs.existsSync(file) ? fs.statSync(file).size : null
  },
  async savedSizes(uris: string[]) {
    return Promise.all(uris.map((uri) => this.savedBytes(uri)))
  },
  async deleteSaved(uri: string) {
    if ((await this.savedBytes(uri)) === null) return 'missing'
    await this.takeBack(uri)
    return 'deleted'
  },
  async renameSaved(uri: string, _savedAt: number, name: string) {
    const file = saved.get(uri)
    if (!file || !fs.existsSync(file)) return { state: 'missing' }
    if (phone.savingFails) return { state: 'refused' }
    const [stem, ending] = [basename(name, extname(name)), extname(name)]
    let target = join(dirname(file), name)
    for (let i = 1; fs.existsSync(target); i++) {
      target = join(dirname(file), `${stem} (${i})${ending}`)
    }
    fs.renameSync(file, target)
    saved.set(uri, target)
    return { state: 'renamed', uri, name: basename(target) }
  },
  savedBeside: async (uri: string, start: string) => {
    const folder = dirname(saved.get(uri) ?? '')
    return [...saved.entries()]
      .filter(([other, path]) => other !== uri && dirname(path) === folder)
      .map(([uri, path]) => ({ uri, name: basename(path) }))
      .filter(({ name }) => name.startsWith(start))
  },
  async readSaved(uri: string, _savedAt: number, most: number) {
    const file = saved.get(uri)
    if (!file || !fs.existsSync(file)) return null
    if (fs.statSync(file).size > most) throw new Error('The file is too large')
    return fs.readFileSync(file, 'utf8')
  },
  async describeFolder(folder: string) {
    const found = phone.folders.get(folder)
    return found
      ? { name: basename(found.name), path: found.name, freeBytes: found.freeBytes }
      : null
  },
  openVideo: async (uri: string, type: string) => void phone.opened.push(`${uri} ${type}`),
  shareFiles: async (uris: string[], type: string) =>
    void phone.shared.push(`${uris.join(' ')} ${type}`),
  showFolder: async (folder: string | null) => void phone.opened.push(folder ?? 'Downloads'),
  pickFolder: async () => phone.picks.shift() ?? null,
  pickTime: async () => phone.picks.shift() ?? null,
  has24Hours: () => phone.has24Hours,
  pickFile: async () => {
    const file = phone.picks.shift()
    if (!file) return null
    const path = `${file}-copy`
    fs.copyFileSync(file, path)
    const uri = `content://com.android.externalstorage.documents/document/primary%3ADownload%2F${basename(file)}`
    saved.set(uri, file)
    return { path, uri, name: basename(file) }
  },
  pickText: async () => {
    const text = phone.picks.shift()
    return text ? { name: 'kites.txt', text } : null
  },
  readShared: async (address: string, most: number) => {
    const text = phone.sharedTexts.get(address) ?? address
    if (text.length > most) throw new Error('The file is too large')
    return { name: 'shared.txt', text }
  },
  async saveText(name: string, text: string) {
    phone.texts.push({ name, text })
    return true
  },
  ownDownloads: async () =>
    [...saved.entries()].map(([uri, path]) => ({ uri, name: basename(path) })),

  async startWork(facts: WorkFacts) {
    phone.isWorking = true
    phone.work.push(facts)
  },
  updateWork: async (facts: WorkFacts) => void phone.work.push(facts),
  showWorkPicture: async (picture: string | null) => void (phone.workPicture = picture),
  endWork: async () => void (phone.isWorking = false),
  setAlarm: async (
    ...[at, , , , sound]: [number | null, string, string, string, string | null]
  ) => {
    phone.alarmAt = at
    phone.alarmSound = sound
  },
  setReminder: async (at: number | null, title: string) =>
    void (phone.reminder = at === null ? null : { at, title }),
  showWaiting: async (text: string | null) => void (phone.waiting = text),
  setConnection: async (
    ...[mode, host, port, user, password, onlyIPv4]: [
      string,
      string,
      number,
      string,
      string,
      boolean,
    ]
  ) => void (phone.way = { mode, host, port, user, password, onlyIPv4 }),
  systemProxy: async () => null,
  reach: async () => phone.reached,
  isWoken: () => phone.isWoken,
  lastEnd: async () => phone.lastEnd,
  canStartOnTime: async () => phone.canStartOnTime,
  askToStartOnTime: async () => void (phone.canStartOnTime = true),
  notify: async (
    ...[title, body, page, sound, video]: [
      string,
      string,
      string,
      string | null,
      NoticeVideo | null,
    ]
  ) => void phone.notices.push({ title, body, page, sound, video }),
  openNoticeSettings: async () => void (phone.isInNoticeSettings = true),
  signState: async () => phone.signState,
  wallpaperTones: () => phone.wallpaper,
  openSignSettings: async () => void (phone.isInSignSettings = true),
  playSound: async (sound: string, choice: string | null) =>
    void phone.sounds.push(choice ? `${sound} of ${choice}` : sound),
  lookAtSounds: async () => phone.deviceSounds,
  applySound: async (choice: string, isPressed: boolean) => {
    phone.appliedSound = choice
    if (isPressed) phone.deviceSounds = { ...phone.deviceSounds, outside: [] }
  },
  async watchHeadphones(isWanted: boolean) {
    phone.isWatchingHeadphones = isWanted
  },
  async watchConnection(isWanted: boolean) {
    phone.isWatchingConnection = isWanted
    if (isWanted) events.emit('onConnection', { connection: phone.connection })
  },
  takeOpened: async () => phone.opener,
  showShortcuts: async (words: Record<string, string>) => void (phone.shortcuts = words),
  takeShortcut: async () => {
    const { pressed } = phone
    phone.pressed = null
    return pressed
  },
  hasFocus: async () => phone.hasFocus,
  readNewCopy: async () => {
    const { copied } = phone
    phone.copied = null
    return copied
  },

  async download(address: string, target: string, maxBytes: number) {
    const file = phone.downloadsFromWeb.get(address)
    if (!file) throw new Error('The update could not be downloaded (404)')
    if (file.length > maxBytes) throw new Error('The update is larger than expected')
    fs.mkdirSync(dirname(target), { recursive: true })
    fs.writeFileSync(target, file)
    events.emit('onDownloadBytes', { target, bytes: file.length })
    return createHash('sha256').update(file).digest('hex')
  },
  setButtonsForDark: async () => undefined,
  isSharing: () => phone.share !== null,
  wantSharePanel: (isWanted: boolean) => void (phone.wantsSharePanel = isWanted),
  shareReady: async (order: number) => order === phone.shareOrder,
  shareShown: async () => undefined,
  closeShare: async () => void (phone.share = null),
  openFromShare: async (text: string | null) => {
    phone.openedFromShare = text ?? 'as it is'
    await phone.untilAppIsInFront
    phone.share = null
  },
  feel: (moment: string) => void phone.felt.push(moment),
  install: async (file: string) => void phone.installed.push(file),
}

export default engine
/** The file behind the address of a saved video. */
export const savedPath = (file: string) => saved.get(file.split('#')[0] ?? '')
