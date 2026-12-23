import type { ExtensionBrowser } from '@shared/api'

/**
 * The extensions that yt-dlp's own guide names. Grabmux opens their exact pages, because a
 * harmful extension once had almost the same name.
 */
export const EXTENSION_PAGES: Record<ExtensionBrowser, string> = {
  chrome:
    'https://chromewebstore.google.com/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc',
  firefox: 'https://addons.mozilla.org/firefox/addon/cookies-txt/',
}
