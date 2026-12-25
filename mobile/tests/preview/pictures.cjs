// Saves a picture of each scene. First build the page with vite and tests/preview/vite.config.mjs.
// electron tests/preview/pictures.cjs <page> <folder> [scene:theme:width:height ...]
const { app, BrowserWindow, nativeTheme } = require('electron')
const { writeFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')

const [page, folder, ...scenes] = process.argv.slice(
  process.argv.findIndex((part) => part.endsWith('pictures.cjs')) + 1,
)
mkdirSync(folder, { recursive: true })
app.commandLine.appendSwitch('force-device-scale-factor', '1')
void app.whenReady().then(async () => {
  for (const scene of scenes) {
    const [name, theme = 'light', width = 412, height = 892] = scene.split(':')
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
    await window.loadFile(page, { hash: name })
    await new Promise((resolve) => setTimeout(resolve, 700))
    const picture = await window.webContents.capturePage()
    writeFileSync(join(folder, `${name}-${theme}-${width}.png`), picture.toPNG())
    window.destroy()
  }
  app.quit()
})
app.on('window-all-closed', () => undefined)
