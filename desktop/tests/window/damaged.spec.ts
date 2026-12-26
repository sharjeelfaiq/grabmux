import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test } from '@playwright/test'
import { launchApp, newProfile } from './launch'
import { openPart, partButton } from './screen'

interface Question {
  message: string
  detail: string
  buttons: string[]
}

/** A profile with a saved video, a good copy of it, and a file that nobody can read any more. */
async function damagedProfile() {
  const profile = newProfile()
  const file = join(profile, 'grabmux.db')
  const app = await launchApp(profile)
  await app.firstWindow()
  await app.close()
  const database = new DatabaseSync(file)
  database.exec(
    `INSERT INTO downloads (video_id, title, quality, file_path, finished_at) VALUES ('aaaaaaaaaaa', 'A video from last week', '{"kind":"best","container":"mkv"}', 'C:/not-there/a.mkv', '2026-12-20T10:00:00.000Z')`,
  )
  database.exec(
    `INSERT OR REPLACE INTO settings VALUES ('goodCopyAt', '${Date.parse('2026-12-21T12:00:00Z')}')`,
  )
  database.prepare('VACUUM INTO ?').run(join(profile, 'grabmux-good-1.db'))
  database.close()
  writeFileSync(file, 'No database at all. '.repeat(500))
  return profile
}

/** Presses this button of the question that Windows shows before there is a window. */
function answering(profile: string, name: string) {
  const script = join(profile, 'answer.cjs')
  const asked = join(profile, 'asked.json')
  writeFileSync(
    script,
    `const { dialog } = require('electron')
     dialog.showMessageBoxSync = (question) => {
       require('node:fs').writeFileSync(${JSON.stringify(asked)}, JSON.stringify(question))
       return question.buttons.findIndex((button) => button.startsWith(${JSON.stringify(name)}))
     }`,
  )
  return {
    launch: () => launchApp(profile, [], undefined, undefined, ['-r', script]),
    question: () => JSON.parse(readFileSync(asked, 'utf8')) as Question,
  }
}

test('goes back to the last good copy of the history and settings', async () => {
  const profile = await damagedProfile()
  const { launch, question } = answering(profile, 'Use the copy')
  const app = await launch()
  const page = await app.firstWindow()
  await openPart(page, 'Saved')
  await expect(page.getByText('A video from last week').first()).toBeVisible()
  const { message, detail, buttons } = question()
  expect(message).toBe('The file with your history and settings is damaged')
  expect(detail).toContain('Your saved videos are not affected')
  expect(detail).toContain('with 1 video in the history')
  expect(buttons).toHaveLength(3)
  expect(buttons[0]).toMatch(/^Use the copy from .*2026/)
  await app.close()
  expect(readFileSync(join(profile, 'grabmux-damaged.db'), 'utf8')).toContain('No database')
})

test('begins with empty lists, and asks no second time', async () => {
  const profile = await damagedProfile()
  const app = await answering(profile, 'Start with').launch()
  const page = await app.firstWindow()
  await expect(page.getByRole('textbox').first()).toBeVisible()
  await expect(partButton(page, 'Saved')).toBeHidden()
  await app.close()
  // Without anyone who answers, a question would hang here.
  const again = await launchApp(profile)
  await again.firstWindow()
  await again.close()
  expect(existsSync(join(profile, 'grabmux-good-1.db'))).toBe(true)
})
