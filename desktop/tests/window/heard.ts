import type { Page } from '@playwright/test'

/** Notes each sound of Grabmux that was played to its end. */
export async function listen(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const heard: string[] = []
    Object.assign(window, { heard })
    const { play } = HTMLMediaElement.prototype
    HTMLMediaElement.prototype.play = function () {
      const name = /grabmux_([a-z_]+)-[^/]*\.wav$/.exec(this.src)?.[1]
      if (name) this.addEventListener('ended', () => heard.push(name))
      return play.call(this)
    }
  })
  return () => page.evaluate(() => (window as unknown as { heard: string[] }).heard)
}
