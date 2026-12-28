import { expect, test } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, goHome, now, openSettings, saveTo } from './screen'

// How exactly the limit is kept is tested in tests/engine/speed-limit.test.ts.
test('limits the speed, and lets the user take the limit away for one download', async () => {
  const profile = newProfile()
  const programs = fakeEngine(newProfile(), {
    hangs_00001: { title: 'Long video', download: 'hang' },
  })
  const app = await launchApp(profile, [], programs)
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ dialog }) => {
      // The download still runs at the end, and Grabmux would ask before it closes.
      dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false })
    })
    await saveTo(app, page, newProfile())
    await openSettings(page, 'Internet', 'Speed limit')
    const field = page.getByRole('textbox', { name: 'Speed limit, in MB per second' })
    const problem = page.getByRole('alert')
    await expect(field).toHaveValue('')
    await field.fill('2.5')
    await expect(problem).toHaveCount(0)
    await field.fill('fast')
    await expect(problem).toContainText('Write a number from 0.1 to 1000')
    await goHome(page)
    // What makes no sense was not kept.
    await openSettings(page, 'Internet', 'Speed limit')
    await expect(field).toHaveValue('2.5')
    await goHome(page)

    await download(page, 'hangs_00001')
    await expect(now(page)).toContainText('Limited to 2.5 MB per second.')
    await button(page, 'No limit for this one').click()
    await expect(now(page)).not.toContainText('Limited to')
    await expect(now(page)).toContainText('Long video')

    await openSettings(page, 'Internet', 'Speed limit')
    await expect(field).toHaveValue('2.5')
    await field.fill('')
    await goHome(page)
    await openSettings(page, 'Internet', 'Speed limit')
    await expect(field).toHaveValue('')

    await openSettings(page, 'Internet', 'Proxy and connection')
    const several = page.getByRole('switch', { name: 'Load several pieces at once' })
    await expect(several).toBeChecked()
    await several.click()
    await expect(several).not.toBeChecked()
  } finally {
    await app.close()
  }
})
