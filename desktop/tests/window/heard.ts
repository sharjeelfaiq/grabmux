import type { Page } from '@playwright/test'

/** Notes each notification sound that was played to its end. */
export async function listen(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const heard: string[] = []
    Object.assign(window, { heard })
    const { play } = HTMLMediaElement.prototype
    HTMLMediaElement.prototype.play = function () {
      // The usual one has the shortest name here, and one of Windows its own.
      const own = /grabmux_([a-z_]+)-[^/]*\.ogg$/.exec(this.src)?.[1]?.replace('two_lines_', '')
      const name = own ?? /^saved:\/\/windows\/(.+)$/.exec(this.src)?.[1]
      if (name) this.addEventListener('ended', () => heard.push(name))
      return play.call(this)
    }
  })
  return () => page.evaluate(() => (window as unknown as { heard: string[] }).heard)
}
