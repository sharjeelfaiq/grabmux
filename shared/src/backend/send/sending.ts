import type { RequestInput, SendDevices, SendItem, SendState } from '@shared/api'
import { shownTitle } from '@shared/facts/files/video-name'
import type { DeviceStore } from '@shared/backend/database/devices'
import type { HistoryStore } from '@shared/backend/database/history'
import type { PictureStore } from '@shared/backend/database/pictures'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { TextStore } from '@shared/backend/database/texts'
import { Inbox } from './inbox'
import { Outbox } from './outbox'
import type { Offered } from './wire'

export interface SendOptions {
  history: HistoryStore
  pictures: PictureStore
  settings: SettingsStore
  /** The words below the videos go with them. */
  texts: Pick<TextStore, 'description' | 'putDescription'>
  devices: DeviceStore
  ownFolders: readonly string[]
  /** How this device is called on the other one. */
  name: string
  /** Hears whether the device must not go to sleep. */
  keepAwake: (hasWork: boolean) => void
  /** The SHA-256 of a file in small hexadecimal letters. */
  sumOf: (file: string) => Promise<string>
  /** Hears each change. */
  changed: (state: SendState) => void
}

const CLOSED: SendState = {
  ...{ step: 'closed', address: null, digits: null, device: null, going: [], coming: [] },
  ...{ moving: null, sent: 0, received: 0, problem: null, question: 0 },
}

export const itemsOf = (items: readonly Offered[]): SendItem[] =>
  items.map((item) => ({
    title: shownTitle(item),
    bytes: item.files.reduce((sum, { bytes }) => sum + bytes, 0),
  }))

/** How often the window hears about a file that moves. */
const EVERY_MS = 250

/** What sending is like on both devices. Only while the user has it open, anything is sent or heard. */
export abstract class Sending {
  state: SendState = CLOSED
  protected readonly outbox: Outbox
  protected readonly inbox: Inbox
  private asked: ((yes: boolean) => void) | undefined
  private questions = 0
  /** Opening and closing wait for each other, so nothing stays open that was closed meanwhile. */
  private last: Promise<unknown> = Promise.resolve()
  private toldAt = 0

  constructor(protected readonly options: SendOptions) {
    this.outbox = new Outbox(options)
    this.inbox = new Inbox(options)
  }

  /** Listens on the PC, and looks for the PC on the phone. */
  protected abstract begin(address: string | undefined): Promise<void>
  protected abstract stop(): Promise<void>

  get devices(): DeviceStore {
    return this.options.devices
  }

  /** It has to be paired again. What it sends or gets now ends too. */
  async forget(id: string): Promise<SendDevices> {
    await this.close()
    this.devices.forget(id)
    return this.devices.list()
  }

  get isMoving(): boolean {
    return this.state.step === 'moving'
  }

  open(input: RequestInput<'send:open'>): Promise<SendState> {
    return this.inTurn(() => this.openNow(input))
  }

  close(): Promise<void> {
    return this.inTurn(() => this.closeNow())
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const done = this.last.then(work)
    this.last = done.catch(() => undefined)
    return done
  }

  private async openNow({ ids, address }: RequestInput<'send:open'>): Promise<SendState> {
    // Any website can open an address, and must not end what is running.
    if (address !== undefined && this.isMoving && !this.state.problem) return this.state
    await this.closeNow()
    const problem = await this.outbox.load(ids)
    this.state = { ...CLOSED, going: itemsOf(this.outbox.items.map(({ offered }) => offered)) }
    if (problem) this.fail(problem)
    else await this.begin(address)
    return this.state
  }

  /** The user has decided about the question with this number. Another one may be there since then. */
  answer(yes: boolean, question = this.state.question): void {
    if (question !== this.state.question) return
    const { asked } = this
    this.asked = undefined
    asked?.(yes)
  }

  private async closeNow(): Promise<void> {
    if (this.state.step === 'closed') return
    this.asked = undefined
    this.change(CLOSED)
    await this.stop()
    await this.inbox.clean()
  }

  /** A new question takes the place of an old one, which nobody answers any more. */
  protected question(change: Partial<SendState>): Promise<boolean> {
    return new Promise((done) => {
      this.asked = done
      this.change({ ...change, question: ++this.questions })
    })
  }

  protected change(change: Partial<SendState>): void {
    this.state = { ...this.state, ...change }
    this.toldAt = 0
    this.tell()
  }

  protected fail(problem: string): void {
    this.asked = undefined
    this.change({ step: 'failed', moving: null, digits: null, problem })
  }

  private tell(): void {
    this.options.keepAwake(this.isMoving)
    this.options.changed(this.state)
  }

  /** Called for each piece of a file. */
  protected moved(moving: NonNullable<SendState['moving']>): void {
    this.state = { ...this.state, step: 'moving', moving, problem: null }
    if (Date.now() - this.toldAt < EVERY_MS) return
    this.tell()
    this.toldAt = Date.now()
  }
}
