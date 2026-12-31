import type { DeviceKind } from '@shared/api'
import { SEND_LOST } from '@shared/facts/send/send-texts'
import { addressFor, targetIn, type Target } from '@shared/facts/send/send-address'
import { Asking, Closed } from './asking'
import { FULL } from './door'
import { Finding } from './finding'
import { LineError, type Line, type Place } from './line'
import { Problem, PROBLEMS } from './problems'
import { itemsOf, Sending, type SendOptions } from './sending'
import { digitsOf, newNumber, promiseOf, VERSION } from './wire'

/** A file is there, and its checksum is worked out. */
const CHECKING = { step: 'moving', moving: null, problem: null } as const

/** Only a phone has a network of its own. Without one, a code does not say whose it is. */
const kindIn = ({ network }: Target): DeviceKind | null => (network ? 'phone' : null)

/** The other device hears the last word in the network that it has made. For longer, this phone does not stay there. */
const LAST_WORD_MS = 3000

/** The side that reads the code. It looks for the device that shows it, and does all the asking. */
export class CallingSide extends Sending {
  private readonly asking: Asking
  private readonly finding: Finding
  /** Over as soon as the network of another phone is not needed any more. Each opening has its own. */
  private link = new AbortController()

  constructor(
    options: SendOptions,
    private readonly line: Line,
    pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
  ) {
    super(options)
    this.asking = new Asking(line, pause, () => {
      if (this.isMoving) this.change({ problem: SEND_LOST })
    })
    this.finding = new Finding(options, line, this.asking, (note) => this.change({ note }))
  }

  protected async begin(address: string | undefined): Promise<void> {
    const turn = ++this.asking.turn
    this.link = new AbortController()
    const read = address === undefined ? undefined : targetIn(address)
    if (address !== undefined && !read) return this.fail(PROBLEMS.notACode)
    void this.run(turn, read).catch((error: unknown) => {
      if (turn !== this.asking.turn || error instanceof Closed) return
      this.leave()
      this.fail(this.reasonFor(error))
    })
  }

  protected async stop(): Promise<void> {
    this.asking.turn++
    this.line.stop()
    this.leave()
  }

  /** The PC should not wait for this phone. Nobody waits for the answer. */
  private leave(): void {
    const { link } = this
    const { place } = this.asking
    this.asking.place = undefined
    if (!place) return link.abort()
    const timer = setTimeout(() => link.abort(), LAST_WORD_MS)
    const over = () => {
      clearTimeout(timer)
      link.abort()
    }
    void this.line.call(place, 'end', '{}').then(over, over)
  }

  private reasonFor(error: unknown): string {
    if (error instanceof Problem) return error.message
    if (!(error instanceof LineError) || error.status === null) return PROBLEMS.lost
    if (error.status === 'full') return PROBLEMS.fullHere
    return error.status === FULL ? PROBLEMS.fullThere : PROBLEMS.refused
  }

  private async run(turn: number, read: Target | undefined): Promise<void> {
    const { link } = this
    const { devices, name } = this.options
    // It leaves its Wi-Fi alone until the user says yes, also for a phone that it knows.
    const isAsked = read && (read.network || !devices.has(read.pin))
    const isMeant = read && (!isAsked || (await this.isMeant(turn, read)))
    // Without a code it looks for the PCs that it knows.
    if (isMeant) this.change({ step: 'looking', device: null, other: kindIn(read) })
    else this.change({ step: 'code', device: null, other: 'pc' })
    const { target, place, hello } = await this.finding.find(turn, isMeant ? read : undefined, link)
    this.asking.place = place
    this.asking.heard()
    if (hello.version !== VERSION) throw new Problem(PROBLEMS.otherVersion)
    const { kind: other = 'pc' } = hello
    this.change({ device: hello.name, other })
    // The other device cannot decide that alone: a false one would say that they know each other.
    if (!hello.isPaired || !devices.has(place.pin)) await this.pair(turn, place)
    // Tomorrow a PC is probably still there. A phone is not, and its network has ended by then.
    const { hosts, port, pin } = target
    const isThere = other === 'pc' && hosts.length > 0
    const address = isThere ? { address: addressFor({ hosts, port, pin }) } : {}
    devices.use({ id: pin, name: hello.name || name, ...address })
    await this.exchange(turn)
    // Everything is done, so nothing is lost if the PC does not hear it.
    await this.asking.askAt(place, 'end', {}).catch(() => undefined)
    this.asking.check(turn)
    this.asking.place = undefined
    link.abort()
    this.change({ step: 'done', moving: null })
  }

  /** Any website can open such an address, so no unknown device hears of this one before a yes. */
  private async isMeant(turn: number, read: Target): Promise<boolean> {
    const other = kindIn(read)
    const isMeant = await this.question({ step: 'connect', device: read.hosts[0] ?? null, other })
    this.asking.check(turn)
    return isMeant
  }

  private async pair(turn: number, { pin }: Place): Promise<void> {
    const number = await newNumber()
    const promise = await promiseOf(number)
    const { number: pcNumber } = await this.asking.ask('pair-begin', { promise }, turn)
    await this.asking.ask('pair-open', { number }, turn)
    const pair = { phone: await this.line.me(), pc: pin, phoneNumber: number, pcNumber }
    const digits = await digitsOf(pair)
    // The user may have closed it meanwhile.
    this.asking.check(turn)
    const user: { says: boolean | null } = { says: null }
    void this.question({ step: 'compare', digits }).then((yes) => {
      user.says = yes
      if (yes && turn === this.asking.turn) this.change({ step: 'wait', digits: null })
    })
    for (;;) {
      const { says } = user
      const { state } = await this.asking.ask('pair-answer', { yes: says }, turn)
      if (state === 'no' || says === false) throw new Problem(PROBLEMS.notPaired)
      if (state === 'yes' && says) return
      await this.asking.rest(turn)
    }
  }

  /** Both tell what they want to send, and both users decide. */
  private async exchange(turn: number): Promise<void> {
    const going = this.outbox.items.map(({ offered }) => offered)
    const { items } = await this.asking.ask('offer', { items: going }, turn)
    let mine: boolean | undefined = items.length > 0 ? undefined : false
    let theirs: boolean | undefined = going.length > 0 ? undefined : false
    if (items.length > 0) {
      const problem = await this.inbox.open(items)
      this.asking.check(turn)
      if (problem) throw new Problem(problem)
      void this.question({
        ...{ step: 'ask', coming: itemsOf(items), room: this.inbox.room },
      }).then((yes) => {
        mine = yes
        if (turn === this.asking.turn) this.change({ step: 'wait', ...(!yes && { coming: [] }) })
      })
    } else this.change({ step: 'wait' })
    while (mine === undefined || theirs === undefined) {
      const { state } = await this.asking.ask('wanted', {}, turn)
      if (state !== 'waiting') theirs ??= state === 'yes'
      if (mine === undefined || theirs === undefined) await this.asking.rest(turn)
    }
    if (theirs) for (const item of going.keys()) await this.push(item, turn)
    if (mine) for (const item of items.keys()) await this.pull(item, turn)
    if (going.length > 0 && !theirs && !mine) throw new Problem(PROBLEMS.notWanted)
  }

  private async push(item: number, turn: number): Promise<void> {
    const sums: string[] = []
    for (const file of this.outbox.items[item]!.files.keys()) {
      const { file: path, bytes: total, title } = this.outbox.file(item, file)!
      await this.asking.lasting(turn, async (place) => {
        const { bytes: from } = await this.asking.askAt(place, 'have', { item, file })
        if (from >= total) return
        const moved = this.hear(turn, title, total, false)
        await this.line.put(place, `${item}/${file}`, { file: path, from, total, moved })
      })
      this.change(CHECKING)
      sums.push(await this.asking.withSigns(this.options.sumOf(path)))
      this.asking.heard()
      this.asking.check(turn)
    }
    const { problem } = await this.asking.ask('finish', { item, sums }, turn)
    if (problem) throw new Problem(problem)
    this.change({ sent: this.state.sent + 1 })
  }

  private async pull(item: number, turn: number): Promise<void> {
    const sums: string[] = []
    for (const file of this.inbox.items[item]!.files.keys()) {
      const { path, bytes: total, title } = this.inbox.file(item, file)!
      await this.asking.lasting(turn, async (place) => {
        const from = await this.inbox.bytesOf(item, file)
        if (from >= total) return
        const moved = this.hear(turn, title, total, true)
        await this.line.get(place, `${item}/${file}`, { file: path, from, total, moved })
      })
      this.change(CHECKING)
      const { sha256 } = await this.asking.ask('sum', { item, file }, turn)
      sums.push(sha256)
    }
    const problem = await this.asking.withSigns(this.inbox.finish(item, sums))
    this.asking.check(turn)
    if (problem) throw new Problem(problem)
    this.change({ received: this.state.received + 1 })
    await this.asking.ask('saved', { item }, turn)
  }

  private hear(turn: number, title: string, total: number, isComing: boolean) {
    return (bytes: number) => {
      if (turn !== this.asking.turn) return
      this.asking.heard()
      this.moved({ title, bytes, total, isComing })
    }
  }
}
