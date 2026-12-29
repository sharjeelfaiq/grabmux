import { expect, test } from '@playwright/test'
import { encode } from 'uqr'
import { launchApp } from './launch'
import { openSettings } from './screen'

const TEXT =
  'Grabmux saves videos that you may keep, as files on your phone or PC. It is free and has no ads. https://grabmux.app'

for (const theme of ['light', 'dark'] as const) {
  test(`has a sentence to copy and a code for a phone, ${theme}`, async () => {
    const app = await launchApp()
    try {
      const page = await app.firstWindow()
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
      // Never touches the clipboard of the person who runs the tests.
      await app.evaluate(({ clipboard }) => {
        const copied: string[] = []
        Object.assign(globalThis, { copied })
        clipboard.writeText = (text) => {
          copied.push(text)
          return Promise.resolve()
        }
      })
      await openSettings(page, 'Help', 'Send Grabmux to a friend')
      const line = page.getByRole('region', { name: 'Send Grabmux to a friend' })
      await expect(line).toContainText(TEXT)
      await line.getByRole('button', { name: 'Copy' }).click()
      await expect(line.getByRole('status')).toHaveText('Copied')
      expect(await app.evaluate(() => (globalThis as { copied?: string[] }).copied)).toEqual([TEXT])

      const code = line.getByRole('img', { name: 'Code for the camera of your phone' })
      await expect(code).toHaveAttribute('data-code', 'https://grabmux.app/download')
      // What is drawn, read point by point from a picture of the window.
      const { data, size } = encode('https://grabmux.app/download', { border: 3, ecc: 'M' })
      const picture = (await code.screenshot()).toString('base64')
      const drawn = await page.evaluate(
        async ([source, size]) => {
          const image = new Image()
          image.src = `data:image/png;base64,${source}`
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.width
          canvas.height = image.height
          const context = canvas.getContext('2d')!
          context.drawImage(image, 0, 0)
          const at = (place: number) => Math.floor(((place + 0.5) * image.width) / Number(size))
          const places = Array.from({ length: Number(size) }, (_, place) => at(place))
          return places.map((y) => places.map((x) => context.getImageData(x, y, 1, 1).data[0]))
        },
        [picture, size] as const,
      )
      // The corners are round, so the points right at them are left out. All of them are in the white edge.
      const fromEdge = (place: number) => Math.min(place, size - 1 - place)
      for (const [y, row] of data.entries()) {
        for (const [x, isDark] of row.entries()) {
          if (fromEdge(x) + fromEdge(y) > 1)
            expect(drawn[y]![x], `${x}, ${y}`).toBe(isDark ? 0 : 255)
        }
      }
    } finally {
      await app.close()
    }
  })
}
