import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, sampleText } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, closePanel, openSettings, panel, queueButton } from './screen'
import { type, usedBefore } from './typed'

test('says that YouTube may hold back better versions, and reads once without the sign-in', async () => {
  const profile = newProfile()
  const file = join(profile, 'cookies.txt')
  writeFileSync(
    file,
    '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1900000000\tLOGIN_INFO\tsecret\n',
  )
  const programs = fakeEngine(join(profile, 'fake'), {
    blocked_001: {
      title: 'First video',
      readError: sampleText('bot-check.txt'),
      needsSignIn: true,
    },
    lowonly_001: { title: 'Low video', heldBackAbove: 360 },
  })
  await usedBefore({ profile, programs }, newProfile())
  const app = await launchApp(profile, [], programs)
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [file] })
    }, file)
    await pasteLink(page, linkOf('blocked_001'))
    await button(page, 'Other things to try').click()
    await button(page, 'Use a YouTube sign-in').click()
    await button(page, 'Choose the file').click()
    await expect(page.getByRole('dialog', { name: /sign-in/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Keep the file' }).click()
    // It is read once more, now with the sign-in.
    await expect(panel(page).getByText('First video')).toBeVisible()

    await pasteLink(page, linkOf('lowonly_001'))
    const best = panel(page).getByRole('radio', { name: /^Best,/ })
    await expect(page.getByText(/only a low quality with your sign-in/)).toBeVisible()
    await expect(best).toHaveAccessibleName(/360p/)

    // The queue saves it as chosen, and says so.
    await queueButton(page).click()
    await button(page, 'Start all').click()
    await expect(page.getByText(/^YouTube offered only a low quality/)).toBeVisible()
    // Someone who does not use the window hears it too.
    for (const args of [['--info'], []]) {
      const said = await type([linkOf('lowonly_001'), ...args], { profile, programs }).ended
      expect(said.errors).toContain('YouTube offered only a low quality')
      expect(said.code).toBe(0)
    }

    await pasteLink(page, linkOf('lowonly_001'))
    await button(page, 'Read without the sign-in').click()
    await expect(best).toHaveAccessibleName(/2160p/)
    await expect(panel(page).getByText(/only a low quality/)).toHaveCount(0)

    await closePanel(page)
    await openSettings(page, 'App', 'Sign-ins')
    await expect(button(page, 'Delete sign-in: YouTube')).toBeVisible()
  } finally {
    await app.close()
  }
})
