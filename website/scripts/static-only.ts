/**
 * The pages have nothing to press that needs a program, except the field "Open in Grabmux" of the
 * home page and the button of /connect. Next.js always adds its scripts to an export. This takes them out again, which lets
 * vercel.json forbid every other script and makes the pages smaller. Then it makes the small
 * scripts of these two. Every page except /connect and the error page also gets the script that asks
 * whether visits may be counted, once the website has an ID for that.
 */
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'vite'
import { WEBSITE } from '../../shared/src/app-info.ts'
import { INDEX_NOW_FILE } from '../src/lib/index-now.ts'
import { visitsId } from '../src/lib/visits.ts'
import { TEST_SERVER } from './test-server.ts'

const out = path.join(import.meta.dirname, '../out')
const FIELD_SCRIPT = /<script type="module" src="\/open-in-app\.js" async=""><\/script>/
const CONNECT_TAG = '<script type="module" src="/connect.js"></script>'
const VISITS_TAG = '<script type="module" src="/visits.js"></script>'
const KEPT_TEXT = new Set(['robots.txt', 'Figtree-licence.txt', INDEX_NOW_FILE])
const TAG = '<script type="module" src="/open-in-app.js"></script>'
let pages = 0
let needsScript = false
for (const entry of await readdir(out, { recursive: true })) {
  const file = path.join(out, entry)
  if (entry.endsWith('.html')) {
    const html = await readFile(file, 'utf8')
    const hasField = FIELD_SCRIPT.test(html)
    let clean = html
      // The description for search engines is data and stays.
      .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/g, '')
      .replace(/<link\b[^>]*\bas="script"[^>]*>/g, '')
    if (/<script(?![^>]*application\/ld\+json)/.test(clean))
      throw new Error(`${entry} has a script`)
    if (hasField) {
      if (entry !== 'index.html') throw new Error(`${entry} may not have the field`)
      clean = clean.replace('</body>', `${TAG}</body>`)
      needsScript = true
    }
    if (entry === 'connect.html') clean = clean.replace('</body>', `${CONNECT_TAG}</body>`)
    // The address of a page that does not exist can hold anything.
    else if (visitsId && !/^(404|_not-found)/.test(entry)) {
      clean = clean.replace('</body>', `${VISITS_TAG}</body>`)
    }
    await writeFile(file, clean)
    pages++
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
if (needsScript) await makeScript('index.ts', 'open-in-app.js')
if (visitsId) {
  const isTest = visitsId === process.env.VISITS_TEST_ID
  const facts = { id: visitsId, origin: isTest ? TEST_SERVER : WEBSITE }
  await makeScript('visits.ts', 'visits.js', { VISITS: JSON.stringify(facts) })
}
console.log(
  `${pages} pages, ${needsScript ? 'two of them with a script' : 'one of them with a script'}` +
    (visitsId ? ', and the question about visits' : ''),
)
