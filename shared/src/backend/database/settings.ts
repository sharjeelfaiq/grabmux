import { aiDeedSchema, type AiDeed } from '@shared/messages/ai-apps'
import { keptAiSavesSchema, type KeptAiSaves } from './ai-saves'
import { handedOverSchema, type HandedOver } from './handed-over'
import { z } from 'zod'
import { queueScheduleSchema, settingsSchema, type QueueSchedule, type Settings } from '@shared/api'
import { cutOffSchema, type CutOff } from '@shared/messages/cut-off'
import { FAILURES } from '@shared/facts/problems/failures'
import { COUNTED, type Ended } from '@shared/facts/problems/health'
import { USUAL_NAMING } from '@shared/facts/files/naming'
import { plannedSchema, type Planned } from '@shared/facts/live/planned'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import { DEFAULT_CONTAINER } from '@shared/facts/video/quality'
import { siteSchema } from '@shared/facts/sites/site-schema'
import { USUAL_SPONSORS } from '@shared/facts/parts/sponsors'
import { DEFAULT_SOUND } from '@shared/facts/app/sounds'
import { DEFAULT_THEME } from '@shared/facts/app/theme'
import { guideStateSchema, type GuideState } from '@shared/backend/guide/guide-state'
import { renewalStateSchema, type RenewalState } from '@shared/backend/engines/renewal-state'
import { placedSchema } from '@shared/backend/downloads/placed'
import type { Database } from './database'

/** Beside the settings of the user, who never sees them. */
const OWN_COPY = 'ownCopy'
const BOT_CHECKS = 'botChecks'
const SCHEDULE = 'schedule'
const PLANNED = 'planned'
const AI_REQUESTS = 'aiRequests'
const AI_LOOKS = 'aiLooks'
const AI_SAVES = 'aiSaves'
const AI_DEEDS = 'aiDeeds'
const AI_CONNECTED = 'aiConnected'
const WORK = 'work'
const CUT_OFF = 'cutOff'
const PLACED = 'placed'
const ENDS = 'ends'
const GUIDE = 'guide'
const RENEWAL = 'renewal'
const BACKUP_FOLDER = 'backupFolder'
const LAST_BACKUP = 'lastBackupAt'
const HANDED_OVER = 'handedOver'

const botChecksSchema = z.partialRecord(
  siteSchema,
  z.object({
    /** In milliseconds. */
    at: z.number(),
    /** No sign-in was saved, so one can be offered. */
    signIn: z.literal('none').optional(),
    /** When the user wants to hear about it again, see queue/reminders.ts. */
    remindAt: z.number().optional(),
    isReminded: z.literal(true).optional(),
  }),
)
const endedSchema = z.custom<Ended>(
  (ended) => ended === 'saved' || (typeof ended === 'string' && Object.hasOwn(FAILURES, ended)),
)
type BotChecks = z.infer<typeof botChecksSchema>

/** Reads and saves settings. A value that no longer makes sense uses its default. */
export class SettingsStore {
  /** The queue shows what depends on the bot checks. */
  whenBotChecksChange: () => void = () => undefined

  constructor(
    private readonly database: Database,
    readonly usualSaveFolder: string,
    /** What suits this kind of device better than the usual defaults. */
    private readonly defaults: Partial<Settings> = {},
  ) {}

  get(): Settings {
    const rows = this.database.prepare('SELECT key, value FROM settings').all() as {
      key: string
      value: string
    }[]
    const settings: Settings = {
      saveFolder: this.usualSaveFolder,
      defaultQuality: { kind: 'best' },
      defaultContainer: DEFAULT_CONTAINER,
      presets: [...FIRST_PRESETS],
      defaultPreset: null,
      noticeRead: false,
      storyNoticeRead: false,
      theme: DEFAULT_THEME,
      wallpaperColours: false,
      notifications: true,
      sounds: true,
      notificationSound: DEFAULT_SOUND,
      statusBar: true,
      sharePanel: true,
      copiedLinks: 'fill',
      onlyFreeConnection: false,
      proxy: 'system',
      onlyIPv4: false,
      severalPieces: true,
      untestedSites: true,
      renewsItself: false,
      renewalOffered: false,
      aiApps: false,
      aiSavedVideos: false,
      hiddenNoticeRead: false,
      whenClosed: 'ask',
      windowZoom: 0,
      speedLimit: null,
      fileDetails: true,
      chapters: true,
      soundCover: 'whole',
      videoCover: false,
      subtitleLanguages: [],
      subtitleFormat: 'srt',
      embedSubtitles: false,
      keepTexts: true,
      showSubtitles: false,
      watchLanguage: null,
      subtitleSize: 'normal',
      ...USUAL_SPONSORS,
      ...USUAL_NAMING,
      ...this.defaults,
    }
    for (const { key, value } of rows) {
      const saved = parseJson(value)
      // What is beside the settings of the user has no place here.
      if (saved === undefined || !Object.hasOwn(settingsSchema.shape, key)) continue
      const parsed = settingsSchema.shape[key as keyof Settings].safeParse(saved)
      if (parsed.success) Object.assign(settings, { [key]: parsed.data })
    }
    return settings
  }

  /** The video link that Grabmux itself copied last. Another text takes its place. */
  get copiedByGrabmux(): string | null {
    return this.read(OWN_COPY) ?? null
  }

  set copiedByGrabmux(link: string | null) {
    this.database.prepare('DELETE FROM settings WHERE key = ?').run(OWN_COPY)
    if (link) this.database.prepare('INSERT INTO settings VALUES (?, ?)').run(OWN_COPY, link)
  }

  /** The sites that asked for proof that the user is not a bot, see bot-checks.ts. */
  get botChecks(): BotChecks {
    const parsed = botChecksSchema.safeParse(parseJson(this.read(BOT_CHECKS) ?? '{}'))
    return parsed.success ? parsed.data : {}
  }

  set botChecks(checks: BotChecks) {
    this.save({ [BOT_CHECKS]: checks })
    this.whenBotChecksChange()
  }

  /** When the queue starts by itself, see schedule.ts. */
  get schedule(): QueueSchedule | null {
    const parsed = queueScheduleSchema.safeParse(parseJson(this.read(SCHEDULE) ?? 'null'))
    return parsed.success ? parsed.data : null
  }

  set schedule(schedule: QueueSchedule | null) {
    this.save({ [SCHEDULE]: schedule })
  }

  /** Streams that have not started yet, see planned-streams.ts. */
  get planned(): Planned[] {
    const parsed = z.array(plannedSchema).safeParse(parseJson(this.read(PLANNED) ?? '[]'))
    return parsed.success ? parsed.data : []
  }

  set planned(planned: Planned[]) {
    this.save({ [PLANNED]: planned })
  }

  /** When AI apps asked a site for something, in milliseconds. */
  get aiRequests(): number[] {
    return this.times(AI_REQUESTS)
  }

  set aiRequests(times: number[]) {
    this.save({ [AI_REQUESTS]: times })
  }

  /** When they looked at a picture of a saved video. */
  get aiLooks(): number[] {
    return this.times(AI_LOOKS)
  }

  set aiLooks(times: number[]) {
    this.save({ [AI_LOOKS]: times })
  }

  private times(key: string): number[] {
    return z.array(z.number()).safeParse(parseJson(this.read(key) ?? '[]')).data ?? []
  }

  /** What they did last, the newest one first. */
  get aiDeeds(): AiDeed[] {
    return z.array(aiDeedSchema).safeParse(parseJson(this.read(AI_DEEDS) ?? '[]')).data ?? []
  }

  set aiDeeds(deeds: AiDeed[]) {
    this.save({ [AI_DEEDS]: deeds })
  }

  /** When an AI app has started Grabmux last. */
  get aiConnectedAt(): number | null {
    return z.number().safeParse(parseJson(this.read(AI_CONNECTED) ?? 'null')).data ?? null
  }

  set aiConnectedAt(at: number | null) {
    this.save({ [AI_CONNECTED]: at })
  }

  /** What AI apps have saved lately, so that they can still ask after a new start. */
  get aiSaves(): KeptAiSaves {
    return keptAiSavesSchema.safeParse(parseJson(this.read(AI_SAVES) ?? '[]')).data ?? []
  }

  set aiSaves(saves: KeptAiSaves) {
    this.save({ [AI_SAVES]: saves })
  }

  /** What is being saved now, see queue/cut-off.ts. */
  get work(): CutOff | null {
    return cutOffSchema.safeParse(parseJson(this.read(WORK) ?? 'null')).data ?? null
  }

  set work(work: CutOff | null) {
    this.save({ [WORK]: work })
  }

  /** The same from before Grabmux was cut off. */
  get cutOff(): CutOff | null {
    return cutOffSchema.safeParse(parseJson(this.read(CUT_OFF) ?? 'null')).data ?? null
  }

  set cutOff(work: CutOff | null) {
    this.save({ [CUT_OFF]: work })
  }

  /** A file that is not in the history yet, see downloads/placed.ts. */
  get placed(): z.infer<typeof placedSchema> | null {
    return placedSchema.safeParse(parseJson(this.read(PLACED) ?? 'null')).data ?? null
  }

  set placed(placed: z.infer<typeof placedSchema> | null) {
    this.save({ [PLACED]: placed })
  }

  /** How the last downloads ended, the newest last, see health.ts. */
  get ends(): Ended[] {
    const parsed = z.array(endedSchema).safeParse(parseJson(this.read(ENDS) ?? '[]'))
    return parsed.success ? parsed.data : []
  }

  addEnd(ended: Ended): void {
    this.save({ [ENDS]: [...this.ends, ended].slice(-COUNTED) })
  }

  /** What the hints depend on, see guide/guide.ts. */
  get guide(): GuideState {
    return guideStateSchema.parse(parseJson(this.read(GUIDE) ?? '{}') ?? {})
  }

  set guide(state: GuideState) {
    this.save({ [GUIDE]: state })
  }

  /** What became of the last renewals, see engines/renewal.ts. */
  get renewal(): RenewalState {
    return renewalStateSchema.parse(parseJson(this.read(RENEWAL) ?? '{}') ?? {})
  }

  set renewal(state: RenewalState) {
    this.save({ [RENEWAL]: state })
  }

  /** Where whole backups go, see settings/backup-work.ts. It belongs to this device, so no copy has it. */
  get backupFolder(): string | null {
    return z.string().safeParse(parseJson(this.read(BACKUP_FOLDER) ?? 'null')).data ?? null
  }

  set backupFolder(folder: string | null) {
    this.save({ [BACKUP_FOLDER]: folder })
  }

  /** When the last one was complete. */
  get lastBackupAt(): number | null {
    return z.number().safeParse(parseJson(this.read(LAST_BACKUP) ?? 'null')).data ?? null
  }

  set lastBackupAt(at: number | null) {
    this.save({ [LAST_BACKUP]: at })
  }

  /** Files that another app got, until the user says whether it saved them. Only on Android. */
  get handedOver(): HandedOver | null {
    return handedOverSchema.safeParse(parseJson(this.read(HANDED_OVER) ?? 'null')).data ?? null
  }

  set handedOver(handedOver: HandedOver | null) {
    this.save({ [HANDED_OVER]: handedOver })
  }

  set(changes: Partial<Settings>): Settings {
    this.save(changes)
    return this.get()
  }

  private read(key: string): string | undefined {
    const row = this.database.prepare('SELECT value FROM settings WHERE key = ?').pluck()
    const saved = row.get(key)
    return typeof saved === 'string' ? saved : undefined
  }

  private save(values: object): void {
    const save = this.database.prepare(
      'INSERT INTO settings VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    )
    this.database.transaction(() => {
      for (const [key, value] of Object.entries(values)) save.run(key, JSON.stringify(value))
    })()
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
