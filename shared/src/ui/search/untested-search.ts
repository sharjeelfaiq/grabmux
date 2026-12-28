import names from '@shared/facts/sites/untested-sites.json'

/** So many names fit on the screen. More words find the others. */
const MOST = 20

/** The search for sites that nobody tested, on the page "Which sites work". */
export const UNTESTED_SEARCH = {
  title: 'Sites that nobody tested',
  text: 'yt-dlp, the program that Grabmux uses, knows many more sites. They may not work. Paste a link from one, and Grabmux asks you before it tries.',
  label: 'Search untested sites',
  placeholder: 'Name of a site',
}

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** What yt-dlp calls the sites with these words in their name. The best ones come first. */
export function findUntested(words: string): { names: string[]; note: string } | null {
  const wanted = plain(words)
  if (!wanted) return null
  const found = names.filter((name) => plain(name).includes(wanted))
  if (found.length === 0) {
    return {
      names: [],
      note: 'No untested site has this name. You can still paste its link, and Grabmux looks for a video on the page.',
    }
  }
  const starts = found.filter((name) => plain(name).startsWith(wanted))
  const others = found.filter((name) => !starts.includes(name))
  const more = found.length - MOST
  return {
    names: [...starts, ...others].slice(0, MOST),
    note: `Not tested with Grabmux.${more > 0 ? ` ${more} more have these letters in their name.` : ''}`,
  }
}
