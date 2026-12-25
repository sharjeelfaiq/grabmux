type Listener = (message: unknown) => void

/** Carries what the backend reports to the screens. */
export class Events {
  private readonly listeners = new Map<string, Set<Listener>>()

  readonly send = (event: string, message: unknown): void => {
    for (const listener of this.listeners.get(event) ?? []) listener(message)
  }

  /** Answers with a function that stops listening. */
  readonly listen = (event: string, listener: Listener): (() => void) => {
    const all = this.listeners.get(event) ?? new Set()
    this.listeners.set(event, all.add(listener))
    return () => void all.delete(listener)
  }
}
