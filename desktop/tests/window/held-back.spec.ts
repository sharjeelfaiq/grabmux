import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, sampleText } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'

test('says that YouTube may hold back better versions, and reads once without the sign-in', async () => {
  const profile = newProfile()
  const file = join(profile, 'cookies.txt')
  writeFileSync(
    file,
    '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1900000000\tLOGIN_INFO\tsecret\n',
  )
  const programs = fakeEngine(join(profile, 'fake'), {
    blocked_001: { readError: sampleText('bot-check.txt') },
    lowonly_001: { title: 'Low video', heldBackAbove: 360 },
  })
  const app = await launchApp(profile, [], programs)
  try {
    const page = await app.firstWindow()
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [file] })
    }, file)
    await pasteLink(page, linkOf('blocked_001'))
    await button('Use a YouTube sign-in').click()
    await button('Choose the file').click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await linkField(page).fill('')
    await pasteLink(page, linkOf('lowonly_001'))
    const best = page.getByRole('radio', { name: /^Best quality/ })
    await expect(page.getByText(/only a low quality with your sign-in/)).toBeVisible()
    await expect(best).toHaveAccessibleName(/360p/)

    // The queue saves it as chosen, and says so.
    await button('Add to queue').click()
    await page
      .getByRole('navigation')
      .getByRole('button', { name: /^Queue/ })
      .click()
    await button('Start queue').click()
    await expect(page.getByText(/^YouTube offered only a low quality/)).toBeVisible()

    await page.getByRole('navigation').getByRole('button', { name: 'Download' }).click()
    await pasteLink(page, linkOf('lowonly_001'))
    await button('Read without the sign-in').click()
    await expect(best).toHaveAccessibleName(/2160p/)
    await expect(page.getByText(/only a low quality/)).toHaveCount(0)

    await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
    await expect(button('Delete sign-in: YouTube')).toBeVisible()
  } finally {
    await app.close()
  }
})
