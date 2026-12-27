// Starts one part for development: npm run desktop, npm run mobile or npm run website. The phone app
// is shown in a browser, because only Linux can build its programs.
// What stands behind "--" goes to the program that starts it, like npm run website -- --port 3001.
import { isInstalled, npm, stop } from './folders.mjs'

const STEPS = { desktop: ['engines', 'dev'], mobile: ['preview'], website: ['dev'] }
/** The preview of the phone app is drawn with the Vite of the desktop app. */
const NEEDS = { desktop: ['desktop'], mobile: ['desktop', 'mobile'], website: ['website'] }

const [folder, ...options] = process.argv.slice(2)
if (folder === 'desktop' && process.platform !== 'win32') {
  stop('The desktop app runs only on Windows 11. "npm run check -- desktop" works here too.')
}
const missing = NEEDS[folder].filter((name) => !isInstalled(name))
if (missing.length > 0) stop(`Run this first: npm run setup -- ${NEEDS[folder].join(' ')}`)
if (folder === 'mobile') {
  console.log(
    'This shows the screens of the phone app in a browser, with sample data. Nothing is downloaded.\n' +
      'Open the address below. Behind "#" stands what it shows, like #queue or #settings.\n',
  )
}

const steps = STEPS[folder]
steps.forEach((step, index) => {
  const isLast = index === steps.length - 1
  const { isDone } = npm(folder, ['run', step, ...(isLast ? ['--', ...options] : [])])
  if (!isDone) process.exit(1)
})
