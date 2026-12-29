import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'

// Google Sans, as the app has it and as the phone gets it. A browser is the only one that can say what a font draws.
const PHONE = join(import.meta.dirname, '../../../mobile/assets/fonts')
let app: ElectronApplication
let page: Page
/** The font of this app, and one for each file of the phone. */
const families = ['Google Sans']

test.beforeAll(async () => {
  app = await launchApp(newProfile(), [], fakeEngine(newProfile(), {}))
  page = await app.firstWindow()
  await expect(page.getByRole('banner')).toBeVisible()
  for (const file of readdirSync(PHONE).filter((name) => name.endsWith('.ttf'))) {
    families.push(file)
    await page.evaluate(
      async ([family, data]) => {
        const letters = Uint8Array.from(atob(data!), (one) => one.charCodeAt(0))
        document.fonts.add(await new FontFace(family!, letters.buffer).load())
      },
      [file, readFileSync(join(PHONE, file)).toString('base64')],
    )
  }
  expect(families).toHaveLength(4)
})
test.afterAll(() => app.close())

/** How wide the words are, and the same with another font for the letters that are missing. */
const widths = (family: string, words: string) =>
  page.evaluate(
    async ([family, words]) => {
      const line = document.createElement('canvas').getContext('2d')!
      const measure = async (other: string) => {
        const font = `600 100px "${family}", ${other}`
        await document.fonts.load(font, words)
        line.font = font
        return line.measureText(words!).width
      }
      return [await measure('monospace'), await measure('serif')]
    },
    [family, words],
  )

const LETTERS = {
  English: 'Download 1080p – “Saved” • 0:03 / 1,234 × 5.6 €',
  French: 'Où çà, œuvre ñ ß ø Å',
  Polish: 'Zażółć gęślą jaźń, Čeština, İğdır',
  Vietnamese: 'ẾẰỖ Những bài hát hay nhất, Đường phố Việt',
  Russian: 'Как сохранить видео, їжак ґанок ў',
  Greek: 'Πώς να αποθηκεύσετε βίντεο',
  Urdu: 'پاکستان کی خوبصورت وادیاں، ٹھنڈے پہاڑ ڑ ژ ۓ ہ ھ ۱۲۳۔ کیا؟',
  Arabic: 'القمر من خلال تلسكوب إلى آخر',
  Hindi: 'हिन्दी में खाना बनाना सीखें, क्षत्रिय १२३।',
}
test('has the letters of all these languages', async () => {
  for (const family of families)
    for (const [language, words] of Object.entries(LETTERS)) {
      const [one, other] = await widths(family, words)
      expect(one, `${language} in ${family}`).toBe(other)
    }
  // It does not have this sign, so the two others draw it.
  const [one, other] = await widths('Google Sans', '≤≤≤≤')
  expect(one).not.toBe(other)
})

test('never draws the logo of Google', async () => {
  for (const family of families)
    for (const word of ['google_logo', 'Google_logo', 'googlelogoligature', 'google_G', 'G_logo']) {
      const [whole] = await widths(family, word)
      // Each letter for itself cannot become a logo. What a pair is moved together is less than that.
      let sum = 0
      for (const letter of word) sum += (await widths(family, letter))[0]!
      expect(Math.abs(whole! - sum) / sum, `${word} in ${family}`).toBeLessThan(0.05)
    }
})

test('has digits of equal width where they are asked for', async () => {
  const digits = await page.evaluate(() => {
    const line = document.createElement('p')
    line.className = 'w-fit font-semibold tabular-nums'
    document.body.append(line)
    const all = [...'0123456789'].map((digit) => {
      line.textContent = digit.repeat(20)
      return line.getBoundingClientRect().width
    })
    line.remove()
    return all
  })
  expect(new Set(digits).size).toBe(1)
})
