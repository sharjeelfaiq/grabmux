import { expect, test } from '@playwright/test'

// No title leaves a single word alone on its last line (GM-642).

const PAGES = [
  ...['/', '/download', '/docs', '/docs/install-on-windows', '/docs/messages', '/help/bot-check'],
  ...['/about', '/releases', '/sites', '/reliability', '/privacy', '/terms', '/licences'],
  ...['/connect', '/404'],
]

for (const width of [320, 390, 768, 1280, 1600]) {
  test(`no title ends with a single word at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const alone: string[] = []
    for (const address of PAGES) {
      await page.goto(address)
      const found = await page.evaluate(async () => {
        await document.fonts.ready
        const lastLine = (title: Element) => {
          const lines: { bottom: number; words: number }[] = []
          const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
          for (let text = texts.nextNode(); text; text = texts.nextNode()) {
            for (const word of text.textContent!.matchAll(/\S+/g)) {
              const range = document.createRange()
              range.setStart(text, word.index)
              range.setEnd(text, word.index + word[0].length)
              const { bottom, height } = range.getBoundingClientRect()
              const line = lines.find((one) => Math.abs(one.bottom - bottom) < height / 2)
              if (line) line.words++
              else lines.push({ bottom, words: 1 })
            }
          }
          return lines.length > 1 && lines.at(-1)!.words === 1
        }
        return [...document.querySelectorAll('h1, h2, h3')]
          .filter((title) => title.checkVisibility({ visibilityProperty: true }) && lastLine(title))
          .map((title) => title.textContent)
      })
      alone.push(...found.map((title) => `${address}: ${title}`))
    }
    expect(alone).toEqual([])
  })
}
