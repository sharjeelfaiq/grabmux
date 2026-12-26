/** The website and the README show the number from here on. The owner may change it. */
export const SHOWN_FROM = 1000

export interface CountedRelease {
  tag_name: string
  draft: boolean
  prerelease: boolean
  assets: { name: string; download_count?: number | undefined }[]
}
/** Such as { "Windows 1.6.0": 3 }. */
export type Counts = Record<string, number>
/** One look at the numbers. */
export interface Count {
  date: string
  counts: Counts
}

const SYSTEMS = { exe: 'Windows', apk: 'Android' }

/**
 * How often each published version was downloaded. Other files, such as latest.yml, are read by the
 * app itself and do not count. Null if a number is missing, because a wrong total is worse than none.
 */
export function countDownloads(releases: CountedRelease[]): Counts | null {
  const counts: Counts = {}
  for (const { tag_name, draft, prerelease, assets } of releases) {
    if (draft || prerelease) continue
    for (const { name, download_count } of assets) {
      const kind = /\.(exe|apk)$/.exec(name)?.[1] as keyof typeof SYSTEMS | undefined
      if (!kind) continue
      if (download_count === undefined || !Number.isInteger(download_count) || download_count < 0) {
        return null
      }
      const version = `${SYSTEMS[kind]} ${tag_name.replace('android-', '')}`
      counts[version] = (counts[version] ?? 0) + download_count
    }
  }
  return Object.keys(counts).length > 0 ? counts : null
}

export const totalOf = (counts: Counts, system = '') =>
  Object.entries(counts)
    .filter(([version]) => version.startsWith(system))
    .reduce((sum, [, count]) => sum + count, 0)

const inWords = (count: number) => count.toLocaleString('en-US')

/** Null while there are too few, or if GitHub did not say how many. */
export const downloadsText = (total: number | null) =>
  total === null || total < SHOWN_FROM ? null : `Downloaded ${inWords(total)} times from GitHub`

const DAY = 24 * 60 * 60 * 1000
/** Whether the page shows an old number, or none although there are enough by now. */
export function isOldCount(page: string, total: number | null, today: Date): boolean {
  if (downloadsText(total) === null) return false
  const shown = /data-counted="(\d{4}-\d{2}-\d{2})"/.exec(page)?.[1]
  return !shown || today.getTime() - Date.parse(shown) > 7 * DAY
}

/** A second look on the same day replaces the first one. */
export const addCount = (history: Count[], count: Count): Count[] => [
  ...history.filter(({ date }) => date !== count.date),
  count,
]

const difference = (now: number, before: number | undefined) =>
  before === undefined ? '-' : now < before ? inWords(now - before) : `+${inWords(now - before)}`

/** The record as a page that GitHub shows. */
export function recordPage(history: Count[]): string {
  const rows = history.map(({ date, counts }, index) => {
    const before = history[index - 1]?.counts
    const cells = ['Windows', 'Android', ''].flatMap((system) => [
      inWords(totalOf(counts, system)),
      difference(totalOf(counts, system), before && totalOf(before, system)),
    ])
    return `| ${[date, ...cells].join(' | ')} |`
  })
  const { counts, date } = history.at(-1)!
  const before = history.at(-2)?.counts
  const versions = Object.entries(counts).map(
    ([version, count]) =>
      `| ${version} | ${inWords(count)} | ${difference(count, before && (before[version] ?? 0))} |`,
  )
  return `# Downloads of Grabmux

GitHub counts how often each file is downloaded, but it gives only a running total. The workflow
"Count the downloads" writes that total down once a week. Only the .exe and .apk files of published
versions count. Updates, repeated downloads and the tests of the project count too, so this is not
the number of people who use Grabmux.

| Date | Windows | New | Android | New | Together | New |
| ---- | ------- | --- | ------- | --- | -------- | --- |
${rows.reverse().join('\n')}

## Each version on ${date}

| Version | Downloads | New |
| ------- | --------- | --- |
${versions.join('\n')}
`
}

/** The line in the README. A picture, because nothing may change the README by itself. */
export function readmePicture(total: number): string {
  const text = downloadsText(total)
  if (!text) return '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>\n'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="24" role="img" aria-label="${text}">
  <style>text { fill: #1f2328; font: 16px "Segoe UI", system-ui, sans-serif } @media (prefers-color-scheme: dark) { text { fill: #e6edf3 } }</style>
  <text x="0" y="17">${text}</text>
</svg>
`
}
