import type { AppName } from './function-parts'

/** What can be installed. The terminal and the AI apps are parts of the one for Windows. */
export const BOTH_APPS: Record<AppName, { name: string; text: string; needs: string }> = {
  phone: {
    name: 'Grabmux for Android',
    text: 'Saves videos on your phone or tablet.',
    needs: 'Needs Android 10 or newer.',
  },
  windows: {
    name: 'Grabmux for Windows',
    text: 'Saves videos on your PC.',
    needs: 'Needs Windows 11, 64-bit.',
  },
}
/** The words that the page Apps has in both. */
export const APPS_WORDS = {
  isThis: 'You are using this one',
  parts: 'These two come with the Windows app.',
  copy: 'Copy',
  copyLabel: 'Copy the address',
  copied: 'Copied',
}
