import type { RequestInput, SendDevices, SendState } from '@shared/api'
import type { DeviceStore } from '@shared/backend/database/devices'
import type { Sending, SendingSides } from './sending'

/**
 * A phone can show a code and read one. Only one of the two sides is open at a time, because both keep
 * what arrives in the same folder.
 */
export class BothSides implements SendingSides {
  /** The one that was opened last. */
  private side: Sending
  /** Each opening and closing has its own, and an old one opens nothing any more. */
  private turn = 0

  constructor(
    private readonly calling: Sending,
    private readonly listening: Sending,
  ) {
    this.side = calling
    // Whatever is opened first waits for it.
    void calling.tidy().catch(() => undefined)
  }

  get devices(): DeviceStore {
    return this.side.devices
  }

  get isMoving(): boolean {
    return this.side.isMoving
  }

  /** Whoever has read a code calls, also while this device shows one of its own. */
  async open(input: RequestInput<'send:open'>): Promise<SendState> {
    const { address, shows } = input
    // Any website can open an address, and must not end what is running.
    if (address !== undefined && this.side.isBusy) return this.side.state
    const turn = ++this.turn
    await this.closeBoth()
    if (turn !== this.turn) return this.side.state
    this.side = address === undefined && shows ? this.listening : this.calling
    return this.side.open(input)
  }

  answer(yes: boolean, question?: number): void {
    this.side.answer(yes, question)
  }

  async close(): Promise<void> {
    this.turn++
    await this.closeBoth()
  }

  async forget(id: string): Promise<SendDevices> {
    await this.close()
    return this.side.forget(id)
  }

  /** Also ends what is still being opened. */
  private async closeBoth(): Promise<void> {
    await Promise.all([this.calling.close(), this.listening.close()])
  }
}
