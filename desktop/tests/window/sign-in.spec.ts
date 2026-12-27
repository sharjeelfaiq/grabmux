import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeDetails, linkOf, readCount } from './fake-details'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { closePanel, openSettings } from './screen'

const failure = { kind: 'bot-check', log: null, engineUpdate: 'none', signIn: 'none' } as const
const saved = (profile: string) => join(profile, 'youtube-session', 'session.bin')

async function openDialog(app: ElectronApplication, page: Page) {
  await fakeDetails(app, { sample_0001: { reply: { status: 'failed', failure } } })
  await pasteLink(page, linkOf('sample_0001'))
  await page.getByRole('button', { name: 'Other things to try' }).click()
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
    await expect(dialog).toContainText('does not always help')
    await expect(dialog.getByRole('button', { name: 'Stay signed out' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(dialog).toHaveCount(0)
    expect(await readCount(app)).toBe(1)
    expect(existsSync(saved(profile))).toBe(false)
    await closePanel(page)
    await openSettings(page, 'App', 'Sign-ins')
    await expect(page.getByText('YouTube sign-in')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('gives every step, and opens the exact page of each extension', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ shell }) => {
      const record = globalThis as { pages?: string[] }
      record.pages = []
      shell.openExternal = (address) => Promise.resolve(void record.pages!.push(address))
    })
    const dialog = await openDialog(app, page)
    await expect(dialog.getByRole('listitem')).toHaveCount(6)
    for (const step of ['allow it in private', 'spare account', 'robots.txt', 'Do not sign out']) {
      await expect(dialog.getByRole('list')).toContainText(step)
    }
    await dialog.getByRole('button', { name: 'Open page for Chrome or Edge' }).click()
    await dialog.getByRole('button', { name: 'Open page for Firefox' }).click()
    await expect
      .poll(() => app.evaluate(() => (globalThis as { pages?: string[] }).pages))
      .toEqual([
        'https://chromewebstore.google.com/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc',
        'https://addons.mozilla.org/firefox/addon/cookies-txt/',
      ])

    await app.evaluate(({ shell }) => {
      shell.openExternal = () => Promise.reject(new Error('No browser'))
    })
    await dialog.getByRole('button', { name: 'Open page for Firefox' }).click()
    await expect(dialog.getByRole('alert')).toContainText('could not open your browser')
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
    const question = page.getByRole('dialog', { name: 'Delete the exported file?' })
    await expect(question).toContainText('"cookies.txt" is still on this PC, and anyone who has it')
    // Nothing goes without a press, and the video waits for the answer.
    expect(existsSync(file)).toBe(true)
    expect(await readCount(app)).toBe(1)
    await question.getByRole('button', { name: 'Delete the file' }).click()
    await expect(question).toHaveCount(0)
    expect(existsSync(file)).toBe(false)
    await expect.poll(() => readCount(app)).toBe(2)
    // Windows itself did the encryption here.
    expect(readFileSync(saved(profile)).includes('secret-value')).toBe(false)
  } finally {
    await app.close()
  }

  app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await openSettings(page, 'App', 'Sign-ins')
    await page.getByRole('button', { name: 'Delete sign-in: YouTube' }).click()
    await expect(page.getByText('YouTube sign-in')).toHaveCount(0)
    expect(existsSync(saved(profile))).toBe(false)
  } finally {
    await app.close()
  }
})

test('keeps the exported file when the user wants that, and says where it is if it cannot go', async () => {
  const profile = newProfile()
  const folder = join(profile, 'exported')
  const file = join(folder, 'cookies.txt')
  const text =
    '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1900000000\tLOGIN_INFO\tvalue\n'
  const app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [file] })
    }, file)
    mkdirSync(folder)
    writeFileSync(file, text)
    const question = page.getByRole('dialog', { name: 'Delete the exported file?' })
    const choose = async () => {
      const dialog = await openDialog(app, page)
      await dialog.getByRole('button', { name: 'Choose the file' }).click()
      await expect(question).toBeVisible()
    }
    await choose()
    await question.getByRole('button', { name: 'Keep the file' }).click()
    await expect(question).toHaveCount(0)
    expect(existsSync(file)).toBe(true)

    // A folder in its place cannot be deleted like a file.
    await choose()
    rmSync(file)
    mkdirSync(file)
    await question.getByRole('button', { name: 'Delete the file' }).click()
    await expect(question.getByRole('alert')).toContainText(`It is in ${folder}.`)
    await question.getByRole('button', { name: 'Close' }).click()
    await expect(question).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('offers a sign-in of its own for each other site that asks for it', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    const link = 'https://www.instagram.com/reel/CKiteReel01/'
    const failure = { kind: 'sign-in', site: 'instagram', log: null, signIn: 'none' } as const
    await fakeDetails(app, { [link]: { reply: { status: 'failed', failure } } })
    await pasteLink(page, link)
    await expect(page.getByRole('alert')).toContainText('Instagram asks for a sign-in')
    await page.getByRole('button', { name: 'Use an Instagram sign-in' }).click()
    const dialog = page.getByRole('dialog', { name: 'Use an Instagram sign-in?' })
    await expect(dialog).toContainText('Instagram may ban an account')
    await expect(dialog).toContainText('private videos stay out also with a sign-in')
    await expect(dialog).toContainText('sign in to instagram.com')
    await expect(dialog).not.toContainText('robots.txt')
    await expect(dialog.getByRole('listitem')).toHaveCount(5)
    await expect(dialog).not.toContainText('YouTube')
  } finally {
    await app.close()
  }
})

test('says who may see it before the first story is opened', async () => {
  const profile = newProfile()
  const link = 'https://www.instagram.com/stories/kites/'
  const failure = { kind: 'story', site: 'instagram', log: null, signIn: 'none' } as const
  const open = async () => {
    const app = await launchApp(profile)
    const page = await app.firstWindow()
    await fakeDetails(app, { [link]: { reply: { status: 'failed', failure } } })
    await pasteLink(page, link)
    return { app, page }
  }
  const first = await open()
  try {
    const { app, page } = first
    const notice = page.getByRole('dialog', { name: 'Others may see that you opened this story' })
    await expect(notice).toContainText('Save only stories that you may save.')
    expect(await readCount(app)).toBe(0)
    await notice.getByRole('button', { name: 'Open the story' }).click()
    await expect(page.getByRole('alert')).toContainText('Instagram did not show this story')
    await expect(page.getByRole('button', { name: 'Use an Instagram sign-in' })).toBeVisible()
    await expect(notice).toHaveCount(0)
  } finally {
    await first.app.close()
  }
  const second = await open()
  await expect(second.page.getByRole('alert')).toContainText('Instagram did not show this story')
  await second.app.close()
})
