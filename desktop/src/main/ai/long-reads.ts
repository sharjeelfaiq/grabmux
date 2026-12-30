import { Refusal } from './refusal'

/** AI apps give up after about a minute, and Grabmux may need some seconds to start before this. */
const ANSWER_MS = 35_000
/** What was read for nobody is forgotten after this. */
const KEPT_MS = 10 * 60 * 1000

/** A slow site can take longer than an AI app waits. Then the next question gets what was read for this one. */
export class LongReads<Result> {
  private readonly running = new Map<string, { read: Promise<Result>; at: number }>()

  constructor(private readonly answerMs = ANSWER_MS) {}

  async ask(key: string, read: () => Promise<Result>): Promise<Result> {
    for (const [key, { at }] of this.running) {
      if (Date.now() - at > KEPT_MS) this.running.delete(key)
    }
    const one = this.running.get(key) ?? { read: read(), at: Date.now() }
    this.running.set(key, one)
    let limit: NodeJS.Timeout | undefined
    const tooLong = new Promise<'too long'>((done) => {
      limit = setTimeout(() => done('too long'), this.answerMs)
    })
    try {
      const answer = await Promise.race([one.read.then((result) => ({ result })), tooLong])
      if (answer !== 'too long') {
        this.running.delete(key)
        return answer.result
      }
    } catch (error) {
      this.running.delete(key)
      throw error
    } finally {
      clearTimeout(limit)
    }
    throw new Refusal(
      'Grabmux is still reading, because the site is slow. Ask the same again in half a minute, and the answer will be there.',
      'still-reading',
    )
  }
}
