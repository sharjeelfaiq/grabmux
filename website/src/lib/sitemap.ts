/**
 * What the sitemap says about the finished pages (GM-355). Nobody keeps a list of pages or days: a page
 * is in it when search engines may show it, and its day comes from a comparison with the page that is
 * online while the new one is built. See scripts/sitemap.ts.
 */

/** The address of a page that search engines may show. The error page and the page for a camera have none. */
export function addressForSearch(html: string): string | undefined {
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) return undefined
  return /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1]
}

/**
 * What a page says between header and footer, without spaces, so that only the words count. Left out are
 * the way back, and that a test result has become old, because this appears by itself with time.
 */
function wordsOf(html: string): string {
  const main = /<main\b[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1]
  if (!main) throw new Error('The page has no main part')
  return main
    .replace(/<nav\b[\s\S]*?<\/nav>/g, '')
    .replace(/<p\b[^>]*data-old-result[\s\S]*?<\/p>/g, '')
    .replace(/<[^>]+>|\s+/g, '')
}

export interface Online {
  /** Null if there is no such page yet. */
  html: string | null
  /** What the sitemap that is online says about it. */
  day?: string | undefined
}

/**
 * The day on which the text of a page last changed. A page that names this day itself, like the legal
 * ones, is believed. If nobody can know the day, there is none: Google ignores all days of a website
 * once some were wrong, so the day of the build is never used for a page that stayed the same.
 */
export function dayOfChange(
  html: string,
  online: Online | undefined,
  today: string,
): string | undefined {
  const own = /"dateModified":"(\d{4}-\d\d-\d\d)"/.exec(html)?.[1]
  if (own || !online) return own
  const isSame = online.html !== null && wordsOf(online.html) === wordsOf(html)
  return isSame ? online.day : today
}

/** The day that a sitemap gives for each address. */
export const daysIn = (sitemap: string) =>
  new Map(
    [...sitemap.matchAll(/<loc>(.*?)<\/loc>\s*(?:<lastmod>(.*?)<\/lastmod>)?/g)].map(
      ([, address, day]) => [address!, day],
    ),
  )

export const sitemapOf = (pages: { address: string; day: string | undefined }[]): string =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map(
      ({ address, day }) =>
        `<url><loc>${address}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`,
    ),
    '</urlset>',
    '',
  ].join('\n')
