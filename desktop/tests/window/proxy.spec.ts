import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { httpProxy, socksProxy, type LocalProxy } from '../engine/local-proxy'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, openSettings } from './screen'

// How yt-dlp and FFmpeg go through a proxy is tested in tests/engine/proxy.test.ts. This is the page,
// and what the app itself asks for: updates, pictures and the test of the connection.
let app: ElectronApplication
let page: Page
let profile: string
let proxies: LocalProxy[]
test.beforeEach(async () => {
  proxies = []
  profile = newProfile()
  await open()
})
test.afterEach(async () => {
  await app.close()
  for (const one of proxies) one.close()
})
async function open() {
  app = await launchApp(profile, [], fakeEngine(newProfile(), {}))
  page = await app.firstWindow()
  await openSettings(page, 'Internet', 'Proxy and connection')
}

const choice = () => page.getByRole('combobox', { name: 'Proxy' })
const field = (name: string) => page.getByLabel(name)
const result = () => page.getByRole('region', { name: 'Connection test' })
async function use(address: string, user: string, password: string) {
  await choice().selectOption('Another proxy')
  await field('Address and port').fill(address)
  await field('Name, if it needs one').fill(user)
  await field('Password, if it needs one').fill(password)
  await button(page, 'Use this proxy').click()
}
/** The proxy answers in place of the sites, so nothing leaves this PC. */
async function started(proxy: Promise<LocalProxy>) {
  const one = await proxy
  proxies.push(one)
  return one
}

test('saves a proxy with a password, keeps it after a restart, and forgets it', async () => {
  await expect(choice()).toHaveValue('system')
  await use('office', '', '')
  await expect(page.getByRole('alert')).toContainText('Write the address like')
  await use('office.invalid:3128', 'eva', 'secret')
  await expect(field('Password, if it needs one')).toHaveValue('')
  await expect(field('Password, if it needs one')).toHaveAttribute('placeholder', 'Saved')
  await expect(field('Address and port')).toHaveValue('http://office.invalid:3128')

  await app.close()
  await open()
  await expect(choice()).toHaveValue('own')
  await expect(field('Name, if it needs one')).toHaveValue('eva')
  expect(readFileSync(join(profile, 'proxy.bin')).includes('secret')).toBe(false)
  await button(page, 'Delete this proxy').click()
  await expect(choice()).toHaveValue('system')
  expect(readdirSync(profile)).not.toContain('proxy.bin')
})

for (const [kind, make] of [
  ['http', httpProxy],
  ['socks5', socksProxy],
] as const) {
  test(`asks only the ${kind} proxy, also for pictures and new versions`, async () => {
    const { port, asked } = await started(make('eva:secret'))
    await use(`${kind}://127.0.0.1:${port}`, 'eva', 'wrong')
    await expect(field('Password, if it needs one')).toHaveValue('')
    await button(page, 'Test the connection').click()
    await expect(result()).toContainText('did not accept the name and password')
    expect(asked).toEqual([])

    await use(`${kind}://127.0.0.1:${port}`, 'eva', 'secret')
    await expect(field('Password, if it needs one')).toHaveValue('')
    await page.evaluate(() => {
      new Image().src = 'https://i.ytimg.com/vi/picture.jpg'
    })
    await expect.poll(() => asked).toContain('i.ytimg.com:443')
    // This proxy lets nobody out.
    await button(page, 'Test the connection').click()
    await expect(result()).toContainText('The proxy does not answer, or refuses.')
    expect(asked).toEqual(expect.arrayContaining(['www.youtube.com:443', 'github.com:443']))
  })
}

test('says that a proxy is not there, and has a choice for IPv4', async () => {
  await use('127.0.0.1:1', '', '')
  // Written in full once it is saved. Before that, the test would go another way.
  await expect(field('Address and port')).toHaveValue('http://127.0.0.1:1')
  await button(page, 'Test the connection').click()
  await expect(result()).toContainText('The proxy does not answer')
  await page.getByRole('switch', { name: 'Only IPv4' }).click()
  await expect(page.getByRole('switch', { name: 'Only IPv4' })).toBeChecked()
})
