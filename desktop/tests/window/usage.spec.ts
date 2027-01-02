import { copyFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { ALL_STEPS } from '@shared/facts/usage/steps'
import { QUESTION, SEE_ALL, SHARE_USE } from '@shared/facts/usage/question'
import { makeMedia, VIDEO_INPUT } from '../engine/local-video'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import { button, downloadButton, goHome, openPart, openSettings } from './screen'

// The window and the backend find no server but the one on this PC.
const ONLY_THIS_PC = '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'

// Only yt-dlp is replaced, and the server.
interface Body {
  event: string
  distinct_id: string
  properties: object
}
const sent: Body[] = []
const languages = new Set<string | undefined>()
const server = createServer((request, response) => {
  languages.add(request.headers['accept-language'])
  let text = ''
  request.on('data', (piece: Buffer) => (text += piece.toString()))
  request.on('end', () => {
    sent.push(JSON.parse(text) as Body)
    response.end('{}')
  })
})
const events = () => sent.map(({ event }) => event)

const sample = join(newProfile(), 'sample.mp4')
test.beforeAll(async () => {
  makeMedia(sample, [...VIDEO_INPUT, '-c:v', 'libopenh264'])
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
})
test.afterAll(() => void server.close())

let profile: string
let app: ElectronApplication
let page: Page
async function open(hasKey = true) {
  const { port } = server.address() as AddressInfo
  const ours = JSON.stringify({ key: 'made-up-key', address: `http://127.0.0.1:${port}/` })
  process.env['GRABMUX_TEST_USAGE'] = hasKey ? ours : ''
  app = await launchApp(
    profile,
    [ONLY_THIS_PC],
    fakeEngine(join(profile, 'engine'), { works_00001: { title: 'Kites' } }),
  )
  page = await app.firstWindow()
  await expect(page.getByRole('main')).toBeVisible()
}
/** With three saved videos. */
async function start(hasKey = true) {
  profile = newProfile()
  await open(hasKey)
  await button(page, 'I understand').click()
  await app.close()
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  const add = database.prepare(
    `INSERT INTO downloads (video_id, title, quality, file_path, finished_at, duration_seconds)
     VALUES (?, ?, '{"kind":"best"}', ?, ?, 60)`,
  )
  const file = join(profile, 'Kites.mp4')
  copyFileSync(sample, file)
  for (let i = 0; i < 3; i++) {
    add.run(
      `works_${10000 + i}`,
      `Kites ${i}`,
      file,
      new Date(Date.UTC(2026, 0, 1, i)).toISOString(),
    )
  }
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('saveFolder', ?)")
    .run(JSON.stringify(newProfile()))
  database.close()
  await open(hasKey)
}
test.afterEach(async () => {
  await app.close()
  sent.splice(0)
  delete process.env['GRABMUX_TEST_USAGE']
})

const card = () => page.getByRole('region', { name: 'Question about your use' })
const toggle = () => page.getByRole('switch', { name: SHARE_USE.name })
/** As with Ctrl+V. The field hears of it before the link stands there. */
async function pasteFor(link: string) {
  await linkField(page).evaluate((field, text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    field.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true }))
  }, link)
  await pasteLink(page, link)
}
/** Opens Saved anew, which is the only moment for the card. */
async function comeBack() {
  await openPart(page, 'Downloading')
  await openPart(page, 'Saved')
}

test('asks, shows and sends nothing without a key', async () => {
  await start(false)
  await comeBack()
  await expect(page.getByText('Kites 2').first()).toBeVisible()
  await expect(card()).toHaveCount(0)
  await openSettings(page, 'App')
  await expect(page.getByText('Theme', { exact: true }).first()).toBeVisible()
  await expect(toggle()).toHaveCount(0)
  await expect(page.getByText(SEE_ALL)).toHaveCount(0)
  expect(sent).toEqual([])
})

test('asks once with two equal answers, and a no stays a no', async () => {
  await start()
  await comeBack()
  await expect(card()).toContainText(QUESTION.text)
  const yes = (await button(page, QUESTION.yes).boundingBox())!
  const no = (await button(page, QUESTION.no).boundingBox())!
  expect([no.width, no.height]).toEqual([yes.width, yes.height])
  const look = (name: string) =>
    button(page, name).evaluate((one) => {
      const { color, backgroundColor, borderColor, fontWeight } = getComputedStyle(one)
      return [color, backgroundColor, borderColor, fontWeight]
    })
  await page.mouse.move(0, 0)
  expect(await look(QUESTION.no)).toEqual(await look(QUESTION.yes))
  // With the keyboard only.
  await button(page, SEE_ALL).focus()
  await page.keyboard.press('Enter')
  await expect(button(page, SEE_ALL)).toHaveAttribute('aria-expanded', 'true')
  for (const line of ALL_STEPS) await expect(card()).toContainText(line)
  await button(page, QUESTION.no).focus()
  await page.keyboard.press('Enter')
  await expect(card()).toHaveCount(0)
  await comeBack()
  await app.close()
  await open()
  await comeBack()
  await expect(page.getByText('Kites 2').first()).toBeVisible()
  await expect(card()).toHaveCount(0)
  await openSettings(page, 'App')
  await expect(toggle()).not.toBeChecked()
  expect(sent).toEqual([])
})

test('does not ask a second time when nobody answered', async () => {
  await start()
  await comeBack()
  await expect(card()).toBeVisible()
  await app.close()
  await open()
  await comeBack()
  await expect(page.getByText('Kites 2').first()).toBeVisible()
  await expect(card()).toHaveCount(0)
  expect(sent).toEqual([])
})

test('sends the way of one video after a yes, and nothing about the video', async () => {
  test.slow()
  await start()
  await comeBack()
  await button(page, QUESTION.yes).click()
  await expect(card()).toHaveCount(0)
  await app.close()
  expect(sent).toEqual([])

  await open()
  await expect.poll(events).toEqual(['opened'])
  await pasteFor(linkOf('works_00001'))
  await expect.poll(events).toEqual(['opened', 'link paste', 'choices'])
  await downloadButton(page).click()
  await expect.poll(events).toContain('ended saved')
  expect(events()).toContain('download video')
  const first = sent[0]!.distinct_id
  expect(new Set(sent.map(({ distinct_id }) => distinct_id))).toEqual(new Set([first]))
  // Not the language of this PC.
  expect([...languages]).toEqual(['en'])
  const all = JSON.stringify(sent)
  for (const word of ['works_', 'youtube', 'Kites', 'mp4', profile.slice(-8)]) {
    expect(all.toLowerCase()).not.toContain(word.toLowerCase())
  }

  // What was sent can be seen, and a press ends it.
  await goHome(page)
  await openSettings(page, 'App')
  await expect(toggle()).toBeChecked()
  await page.getByText(SEE_ALL).click()
  await expect(page.getByText('A link was added: with Paste', { exact: true })).toBeVisible()
  await expect(page.getByText(first)).toBeVisible()
  await toggle().click()
  await expect(toggle()).not.toBeChecked()
  const count = sent.length
  await comeBack()
  await openSettings(page, 'Help')
  await button(page, 'What Grabmux can do').click()
  await page.waitForTimeout(300)
  expect(sent).toHaveLength(count)
})
