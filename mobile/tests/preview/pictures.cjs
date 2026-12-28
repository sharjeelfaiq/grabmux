// Saves a picture of each scene. First build the page with vite and tests/preview/vite.config.mjs.
// The parts have commas between them, because Electron takes a colon for a web address.
// electron tests/preview/pictures.cjs <page> <folder> [scene,theme,width,height,touch ...]
// The touch is "press=" with the name of something that a finger holds down, or "tab=" with how often a
// keyboard goes on, or "scroll=300~260" for the ways that the page goes one after the other.
// With GRABMUX_FAULTS=1 it goes through each page and names words that are cut, broken or covered.
const { app, BrowserWindow, nativeTheme, session } = require('electron')
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')

const [page, folder, ...scenes] = process.argv.slice(
  process.argv.findIndex((part) => part.endsWith('pictures.cjs')) + 1,
)
// A folder with photos, so that the pictures are not empty.
const photos = process.env.GRABMUX_PHOTOS
mkdirSync(folder, { recursive: true })
app.commandLine.appendSwitch('force-device-scale-factor', '1')

const FAULTS = join(__dirname, 'faults.js')
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function touch({ webContents }, what) {
  const [way, value] = what.split('=')
  if (way === 'tab') {
    // A hidden window has no keyboard otherwise.
    webContents.debugger.attach()
    await webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true })
    for (let i = 0; i < Number(value); i++) {
      for (const type of ['keyDown', 'keyUp']) webContents.sendInputEvent({ type, keyCode: 'Tab' })
    }
  } else if (way === 'scroll') {
    for (const y of value.split('~')) {
      await webContents.executeJavaScript(`{
        const pages = [...document.querySelectorAll('div')].filter(
          (one) => one.scrollHeight > one.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(one).overflowY),
        )
        const isSeen = (one) => { const box = one.getBoundingClientRect(); return box.left >= 0 && box.left < innerWidth }
        // Its own scrollTo is that of React Native.
        pages.filter(isSeen).at(-1).scrollTop = ${Number(y)}
      }`)
      await pause(400)
    }
  } else {
    const place = await webContents.executeJavaScript(`{
      const isIt = (one) => [one.getAttribute('aria-label'), one.textContent].includes(${JSON.stringify(value)})
      const found = [...document.querySelectorAll('[role], [tabindex]')].filter(isIt).at(-1)
      found?.scrollIntoView({ block: 'center' })
      const box = found?.getBoundingClientRect()
      box && { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
    }`)
    if (!place) return console.log('Not found:', value)
    webContents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...place })
  }
  // As long as Android waits until something counts as held.
  await pause(way === 'press' ? 800 : 300)
}
/** Looks at the whole page, one part after the other. */
async function findFaults({ webContents }, scene) {
  const found = new Set()
  for (let i = 0; i < 12; i++) {
    const faults = await webContents.executeJavaScript(readFileSync(FAULTS, 'utf8'))
    for (const fault of faults) found.add(fault)
    const isAtEnd = await webContents.executeJavaScript(`{
      const page = [...document.querySelectorAll('div')].filter((one) => {
        const { left } = one.getBoundingClientRect()
        const isLong = one.scrollHeight > one.clientHeight + 1 && one.clientHeight > innerHeight / 3
        return isLong && /auto|scroll/.test(getComputedStyle(one).overflowY) && left >= 0 && left < innerWidth
      }).at(-1)
      const before = page?.scrollTop
      if (page) page.scrollTop += page.clientHeight * 0.7
      !page || page.scrollTop === before
    }`)
    if (isAtEnd) break
    await pause(250)
  }
  for (const fault of found) console.log(`${scene}: ${fault}`)
}
void app.whenReady().then(async () => {
  // The videos are made up, so nobody is asked for their pictures.
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['https://*/*', 'http://*/*'] },
    (_request, answer) => answer({ cancel: true }),
  )
  for (const scene of scenes) {
    const [name, theme = 'light', width = 412, height = 892, what = ''] = scene.split(',')
    nativeTheme.themeSource = theme
    const window = new BrowserWindow({
      show: false,
      frame: false,
      width: Number(width),
      height: Number(height),
      webPreferences: { offscreen: true, webSecurity: false },
    })
    window.webContents.on('console-message', ({ level, message }) => {
      if (level === 'error') console.log(name, message)
    })
    await window.loadFile(page, { hash: name, query: photos ? { photos } : {} })
    const isEmpty = () => window.webContents.executeJavaScript('!document.body.innerText.trim()')
    for (let i = 0; i < 50 && (await isEmpty()); i++) await pause(100)
    // The first page of the program is still loading its pictures.
    await pause(
      /left/.test(name)
        ? 5000
        : /held|pulled|thousands|answered|menu-|field-|open-line-|drag-/.test(name)
          ? 3000
          : scene === scenes[0]
            ? 1500
            : 700,
    )
    if (what) await touch(window, what)
    // With this in the environment, it also names words that are cut or covered.
    if (process.env.GRABMUX_FAULTS) await findFaults(window, scene)
    const picture = await window.webContents.capturePage()
    const file = [name, theme, width, ...what.replace(/\W+/g, '-').split(' ')].filter(Boolean)
    writeFileSync(join(folder, `${file.join('-')}.png`), picture.toPNG())
    window.destroy()
  }
  app.quit()
})
app.on('window-all-closed', () => undefined)
