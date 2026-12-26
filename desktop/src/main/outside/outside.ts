import type { DownloadEvent, QueueState } from '@shared/api'
import { OutsideSave, type Around, type Wish } from './outside-save'

/** Everything that is being saved for the terminal and for other apps. */
export class Outside {
  private readonly running = new Set<OutsideSave>()

  constructor(readonly around: Around) {}

  save(wish: Wish, onChange: (save: OutsideSave) => void = () => undefined): OutsideSave {
    const save = new OutsideSave(this.around, wish, onChange)
    this.running.add(save)
    void save.done.then(() => this.running.delete(save))
    return save
  }

  get isSaving(): boolean {
    return this.running.size > 0
  }

  hear(event: DownloadEvent): void {
    for (const save of this.running) save.hear(event)
  }

  hearQueue(queue: QueueState): void {
    for (const save of this.running) save.hearQueue(queue)
  }
}
