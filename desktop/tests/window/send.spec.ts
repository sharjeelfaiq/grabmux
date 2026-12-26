import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { device, phoneOf, readCode, until } from '../unit/send/two-devices'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, openSettings, savedTiles, saveTo } from './screen'

test('sends a saved video to a phone and gets one from there', async () => {
  // The window plays the PC, and this test plays the phone on the same computer.
  process.env['GRABMUX_TEST_PHONE'] = '127.0.0.1'
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
  })
  const app = await launchApp(newProfile(), [], programs)
  delete process.env['GRABMUX_TEST_PHONE']
  const page = await app.firstWindow()
  const folder = newProfile()
  await saveTo(app, page, folder)
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)

  await page.getByRole('button', { name: /^More/ }).first().click()
  await button(page, 'Send to phone: First video').click()
  const panel = page.getByRole('dialog', { name: 'Send to phone' })
  await expect(panel.getByRole('checkbox')).toBeChecked()
  await panel.getByRole('button', { name: 'Send 1 video' }).click()
  const code = page.getByRole('img', { name: 'Code for the camera of your phone' })
  await expect(code).toBeVisible()

  const phone = device('Pixel 8')
  const id = phone.save('youtube:bbbbbbbbbbb', 'From the phone.mp4', 'a clip of the phone')
  const here = phoneOf(phone)
  // What the camera would read.
  const address = (await code.getAttribute('data-code'))!
  await readCode(here, address, [id])
  await expect(
    page.getByRole('dialog', { name: 'Does Pixel 8 show the same number?' }),
  ).toBeVisible()
  await until(() => here.state.step === 'compare')
  await expect(page.getByText(here.state.digits!)).toBeVisible()
  await button(page, 'Yes, the same').click()
  here.answer(true)
  const offer = page.getByRole('dialog', { name: 'Pixel 8 wants to send you 1 video' })
  await expect(offer).toContainText('Title of youtube:bbbbbbbbbbb')
  await until(() => here.state.step === 'ask')
  here.answer(true)
  await offer.getByRole('button', { name: 'Save 1 video' }).click()
  const done = page.getByRole('dialog', { name: 'Done' })
  await expect(done).toContainText('1 video sent. 1 video received, now under Saved.')
  expect(readFileSync(join(folder, 'From the phone.mp4'), 'utf8')).toBe('a clip of the phone')
  expect(phone.options.history.list()).toHaveLength(2)
  await done.getByRole('button', { name: 'Close' }).last().click()
  await expect(await savedTiles(page)).toHaveCount(2)

  await openSettings(page, 'Lists', 'Paired devices')
  await expect(page.getByRole('heading', { name: 'Pixel 8' })).toBeVisible()
  await button(page, 'Remove Pixel 8').click()
  await expect(page.getByRole('heading', { name: 'Pixel 8' })).toHaveCount(0)
  await here.close()
  await app.close()
})
