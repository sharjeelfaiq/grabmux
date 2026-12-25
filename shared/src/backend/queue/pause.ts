/** A wait that can be ended before its time. */
export class Pause {
  private finish: (() => void) | undefined

  begin(ms: number): Promise<void> {
    return new Promise((done) => {
      const timer = setTimeout(done, ms)
      this.finish = () => {
        clearTimeout(timer)
        done()
      }
    })
  }

  end(): void {
    this.finish?.()
  }
}
