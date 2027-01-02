import type { DeviceKind, RequestInput, SendDevices, SendItem, SendState } from '@shared/api'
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
  kind: DeviceKind
  /** Hears each step, because the device must not go to sleep in some of them. */
  keepAwake: (step: SendState['step']) => void
  /** The SHA-256 of a file in small hexadecimal letters. */
  sumOf: (file: string) => Promise<string>
  /** Hears each change. */
  changed: (state: SendState) => void
}

const CLOSED: SendState = {
  ...{ step: 'closed', address: null, digits: null, device: null, other: null },
  ...{ going: [], coming: [], room: null, moving: null, sent: 0, received: 0 },
  ...{ problem: null, note: null, question: 0 },
}

export const itemsOf = (items: readonly Offered[]): SendItem[] =>
  items.map((item) => ({
    title: shownTitle(item),
    bytes: item.files.reduce((sum, { bytes }) => sum + bytes, 0),
  }))

/** How often the window hears about a file that moves. */
const EVERY_MS = 250

/** What the app needs of sending. A PC has one side of it. */
export type SendingSides = Pick<
  Sending,
  'open' | 'answer' | 'close' | 'forget' | 'devices' | 'isMoving'
>

/** So that no number belongs to two questions, also when the other side has taken over. */
let questions = 0

/** What sending is like on both devices. Only while the user has it open, anything is sent or heard. */
export abstract class Sending {
  state: SendState = CLOSED
  protected readonly outbox: Outbox
  protected readonly inbox: Inbox
  private asked: ((yes: boolean) => void) | undefined
  /** Opening and closing wait for each other, so nothing stays open that was closed meanwhile. */
  private last: Promise<unknown> = Promise.resolve()
  private opening = new AbortController()
  private toldAt = 0

  constructor(protected readonly options: SendOptions) {
    this.outbox = new Outbox(options)
    this.inbox = new Inbox(options)
  }

  /** Listens, or looks for the device that does. If the signal comes, nobody waits for it any more. */
  protected abstract begin(address: string | undefined, signal: AbortSignal): Promise<void>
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

  /** True while a file is moving, and not while the connection is lost. */
  get isBusy(): boolean {
    return this.isMoving && !this.state.problem
  }

  /** Removes the half of a file that is still there if the app ended while it came. */
  tidy(): Promise<void> {
    return this.inTurn(() => this.inbox.removeOld())
  }

  open(input: RequestInput<'send:open'>): Promise<SendState> {
    const signal = this.giveUp()
    return this.inTurn(() => this.openNow(input, signal))
  }

  close(): Promise<void> {
    this.giveUp()
    return this.inTurn(() => this.closeNow())
  }

  /**
   * The phone has closed its door because it was put away. Whoever comes back gets a new code for the same videos.
   * It does nothing once the two devices are connected.
   */
  renew(): Promise<void> {
    const { signal } = this.opening
    return this.inTurn(async () => {
      if (signal.aborted || !['code', 'compare'].includes(this.state.step)) return
      await this.stop()
      this.change({ address: null, digits: null, device: null, other: null, note: null })
      await this.begin(undefined, signal)
    })
  }

  /** Ends what is still being opened, because making a code can take a while. The next one has a new signal. */
  private giveUp(): AbortSignal {
    this.opening.abort()
    this.opening = new AbortController()
    return this.opening.signal
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const done = this.last.then(work)
    this.last = done.catch(() => undefined)
    return done
  }

  private async openNow(
    { ids, address }: RequestInput<'send:open'>,
    signal: AbortSignal,
  ): Promise<SendState> {
    // Any website can open an address, and must not end what is running.
    if (address !== undefined && this.isBusy) return this.state
    await this.closeNow()
    if (signal.aborted) return this.state
    const problem = await this.outbox.load(ids)
    if (signal.aborted) return this.state
    this.state = { ...CLOSED, going: itemsOf(this.outbox.items.map(({ offered }) => offered)) }
    if (problem) this.fail(problem)
    else await this.begin(address, signal)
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
      this.change({ ...change, question: ++questions })
    })
  }

  protected change(change: Partial<SendState>): void {
    this.state = { ...this.state, ...change }
    this.toldAt = 0
    this.tell()
  }

  protected fail(problem: string): void {
    this.asked = undefined
    this.change({ step: 'failed', moving: null, digits: null, note: null, problem })
  }

  private tell(): void {
    this.options.keepAwake(this.state.step)
    this.options.changed(this.state)
  }

  /** What the user reads while the connection is lost and a file moves. Null as soon as it is there again. */
  lost(text: string | null): void {
    if (this.isMoving && this.state.problem !== text) this.change({ problem: text })
  }

  /** Called for each piece of a file. */
  protected moved(moving: NonNullable<SendState['moving']>): void {
    this.state = { ...this.state, step: 'moving', moving, problem: null }
    if (Date.now() - this.toldAt < EVERY_MS) return
    this.tell()
    this.toldAt = Date.now()
  }
}
