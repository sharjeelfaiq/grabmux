/**
 * Next.js always adds its scripts to an export. This takes them out again, which lets vercel.json
 * forbid them and makes the pages smaller. Then it adds the few small scripts that are our own: one for
 * the start page, one for the docs, one for the download page and one for /connect. Every other page has none. Once the website has
 * an ID for counting visits, all pages but /connect and the error page also get the script that asks for it.
 */
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'vite'
import { WEBSITE } from '../../shared/src/app-info.ts'
import { INDEX_NOW_FILE } from '../src/lib/index-now.ts'
import { visitsId } from '../src/lib/visits.ts'
import { TEST_SERVER } from './test-server.ts'

const out = path.join(import.meta.dirname, '../out')
const VISITS_TAG = '<script type="module" src="/visits.js"></script>'
const KEPT_TEXT = new Set(['robots.txt', 'google-sans-licence.txt', INDEX_NOW_FILE])

/** The script of a page, by what is on it. */
const scriptOf = (entry: string, html: string) =>
  entry === 'index.html'
    ? 'home.js'
    : entry === 'connect.html'
      ? 'connect.js'
      : entry === 'download.html'
        ? 'download.js'
        : html.includes('id="all-guides"')
          ? 'docs.js'
          : null

const FONT_LINK = /<link\b[^>]*\bas="font"[^>]*>/
/** Next.js leaves it out on the page for wrong addresses (GM-645). */
const fontLink = FONT_LINK.exec(await readFile(path.join(out, 'download.html'), 'utf8'))?.[0]
if (!fontLink) throw new Error('No page asks for the typeface first')

const counts: Record<string, number> = {}
for (const entry of await readdir(out, { recursive: true })) {
  const file = path.join(out, entry)
  if (entry.endsWith('.html')) {
    const html = await readFile(file, 'utf8')
    let clean = html
      // The description for search engines is data and stays.
      .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/g, '')
      .replace(/<link\b[^>]*\bas="script"[^>]*>/g, '')
    // On the start page, the typeface and the large picture would wait for each other: 0.4 seconds more until a
    // slow phone shows it (GM-522). Its words may move a little instead. On a page full of text, that would jump.
    if (entry === 'index.html') clean = clean.replace(FONT_LINK, '')
    else if (!FONT_LINK.test(clean)) clean = clean.replace('</head>', `${fontLink}</head>`)
    if (/<script(?![^>]*application\/ld\+json)/.test(clean))
      throw new Error(`${entry} has a script`)
    // vercel.json forbids these too, so the browser would leave them out.
    if (/<[^>]+ style="/.test(clean)) throw new Error(`${entry} has a style in its code`)
    const script = scriptOf(entry, clean)
    if (script)
      clean = clean.replace('</body>', `<script type="module" src="/${script}"></script></body>`)
    // The address of a page that does not exist can hold anything.
    if (visitsId && !/^(404|_not-found|connect)/.test(entry)) {
      clean = clean.replace('</body>', `${VISITS_TAG}</body>`)
    }
    await writeFile(file, clean)
    counts[script ?? 'none'] = (counts[script ?? 'none'] ?? 0) + 1
  } else if (/\.(js|map|txt)$/.test(entry) && !KEPT_TEXT.has(entry)) {
    // The scripts, and the page data that only they read.
    await rm(file)
  }
}

const website = path.join(out, '..')
const makeScript = (entry: string, name: string, define = {}) =>
  build({
    root: website,
    configFile: false,
    publicDir: false,
    define,
    logLevel: 'warn',
    resolve: {
      alias: {
        '@app': path.join(website, '../shared/src'),
        '@shared': path.join(website, '../shared/src'),
      },
    },
    plugins: [
      {
        name: 'own-code-only',
        enforce: 'pre',
        // On GitHub a package that only the apps use cannot be found. Where the apps are
        // installed it would be, and make the script many times larger.
        resolveId(source) {
          if (
            /^@?[a-z]/.test(source) &&
            !/^@(app|shared)\//.test(source) &&
            !source.startsWith('src/')
          )
            throw new Error(`The script of the website cannot use the package ${source}`)
        },
      },
    ],
    build: {
      outDir: out,
      emptyOutDir: false,
      lib: { entry: `src/script/${entry}`, formats: ['es'], fileName: () => name },
    },
  })
await makeScript('connect.ts', 'connect.js')
await makeScript('docs.ts', 'docs.js')
await makeScript('download.ts', 'download.js')
await makeScript('home.ts', 'home.js')
// The start page loads it after the words, and only where it can be drawn.
await makeScript('scene.js', 'scene.js')
if (visitsId) {
  const isTest = visitsId === process.env.VISITS_TEST_ID
  const facts = { id: visitsId, origin: isTest ? TEST_SERVER : WEBSITE }
  await makeScript('visits.ts', 'visits.js', { VISITS: JSON.stringify(facts) })
}
console.log('Pages by script:', counts, visitsId ? 'and the question about visits' : '')
