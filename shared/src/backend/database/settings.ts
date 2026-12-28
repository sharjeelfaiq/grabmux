import { keptAiSavesSchema, type KeptAiSaves } from './ai-saves'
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
const AI_SAVES = 'aiSaves'
const WORK = 'work'
const CUT_OFF = 'cutOff'
const PLACED = 'placed'
const ENDS = 'ends'
const GUIDE = 'guide'
const RENEWAL = 'renewal'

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
      notifications: true,
      sounds: true,
      copiedLinks: 'fill',
      onlyFreeConnection: false,
      proxy: 'system',
      onlyIPv4: false,
      severalPieces: true,
      untestedSites: true,
      renewsItself: false,
      renewalOffered: false,
      aiApps: false,
      hiddenNoticeRead: false,
      whenClosed: 'ask',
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
      if (saved === undefined) continue
      const parsed = settingsSchema.partial().safeParse({ [key]: saved })
      if (parsed.success) Object.assign(settings, parsed.data)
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
    const parsed = z.array(z.number()).safeParse(parseJson(this.read(AI_REQUESTS) ?? '[]'))
    return parsed.success ? parsed.data : []
  }

  set aiRequests(times: number[]) {
    this.save({ [AI_REQUESTS]: times })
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
