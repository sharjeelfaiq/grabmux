import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeDetails, linkOf, readCount } from './fake-details'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

const failure = { kind: 'bot-check', log: null, engineUpdate: 'none', signIn: 'none' } as const
const saved = (profile: string) => join(profile, 'youtube-session', 'session.bin')

async function openDialog(app: ElectronApplication, page: Page) {
  await fakeDetails(app, { sample_0001: { reply: { status: 'failed', failure } } })
  await pasteLink(page, linkOf('sample_0001'))
  await page.getByRole('button', { name: 'Use a YouTube sign-in' }).click()
  return page.getByRole('dialog', { name: 'Use a YouTube sign-in?' })
}

test('warns about the risk, and does nothing when the user declines', async () => {
  const profile = newProfile()
  const app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    const dialog = await openDialog(app, page)
    await expect(dialog).toContainText('may ban an account')
    await expect(dialog).toContainText('Use a spare account')
    await expect(dialog).toContainText('does not always get past')
    await expect(dialog.getByRole('button', { name: 'Stay signed out' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog).toHaveCount(0)
    expect(await readCount(app)).toBe(1)
    expect(existsSync(saved(profile))).toBe(false)
    await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByText('YouTube sign-in')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('saves the sign-in encrypted, reads the video once more, and can delete it', async () => {
  const profile = newProfile()
  const file = join(profile, 'cookies.txt')
  const cookie = '.youtube.com\tTRUE\t/\tTRUE\t1900000000\tLOGIN_INFO\tsecret-value\n'
  let app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [file] })
    }, file)
    const dialog = await openDialog(app, page)
    const choose = dialog.getByRole('button', { name: 'Choose the file' })
    writeFileSync(file, 'something else')
    await choose.click()
    await expect(dialog.getByRole('alert')).toContainText('cannot be used')
    expect(await readCount(app)).toBe(1)

    writeFileSync(file, `# Netscape HTTP Cookie File\n${cookie}`)
    await choose.click()
    await expect(dialog).toHaveCount(0)
    await expect.poll(() => readCount(app)).toBe(2)
    // Windows itself did the encryption here.
    expect(readFileSync(saved(profile)).includes('secret-value')).toBe(false)
  } finally {
    await app.close()
  }

  app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Delete sign-in' }).click()
    await expect(page.getByText('YouTube sign-in')).toHaveCount(0)
    expect(existsSync(saved(profile))).toBe(false)
  } finally {
    await app.close()
  }
})
