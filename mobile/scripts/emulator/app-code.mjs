// The code of the apps for programs that run with Node beside the emulator, and a device of theirs that can send.
// Only the packages of shared/ are needed. Everything else comes from the files as they are.
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { basename, extname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const top = join(import.meta.dirname, '../../..')
const { ModuleKind, ScriptTarget, transpile } = createRequire(join(top, 'shared/'))('typescript')
const SHARED = pathToFileURL(join(top, 'shared/package.json')).href
const AS_JS = { module: ModuleKind.ESNext, target: ScriptTarget.ESNext }
const PLACES = { '@shared/': 'shared/src', '@platform/': 'desktop/src/main/platform' }
registerHooks({
  // The code names its files as the bundlers of the apps want it: without the ending.
  resolve(name, context, next) {
    const start = Object.keys(PLACES).find((one) => name.startsWith(one))
    const from = context.parentURL
    const file = start
      ? join(top, PLACES[start], name.slice(start.length))
      : name.startsWith('.') && from && join(fileURLToPath(from), '..', name)
    // Only the packages of shared/ are there when GitHub tries the phone app.
    if (!file)
      return next(name, /^[\w@]+(\/|$)/.test(name) ? { ...context, parentURL: SHARED } : context)
    if (extname(file) || !existsSync(`${file}.ts`)) return next(name, context)
    return next(pathToFileURL(`${file}.ts`).href, context)
  },
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, context)
    const source = transpile(readFileSync(new URL(url), 'utf8'), AS_JS)
    return { format: 'module', source, shortCircuit: true }
  },
})
/** The code in a file, from the top of the repository. */
export const load = (path) => import(pathToFileURL(join(top, path)).href)

const [{ migrate }, { DeviceStore }, { HistoryStore }, { PictureStore }, { SettingsStore }] =
  await Promise.all(
    ['migrate', 'devices', 'history', 'pictures', 'settings'].map((name) =>
      load(`shared/src/backend/database/${name}.ts`),
    ),
  )
export const { newIdentity } = await load('desktop/src/main/send/certificate.ts')

/** Node's own SQLite with the names of the one in the Windows app, which has to be compiled. */
function openDatabase() {
  const file = new DatabaseSync(':memory:')
  const prepare = (sql, first = (row) => row) => {
    const statement = file.prepare(sql)
    return {
      run: (...values) => statement.run(...values),
      get: (...values) => first(statement.get(...values)),
      all: (...values) => statement.all(...values).map(first),
      pluck: () => prepare(sql, (row) => row && Object.values(row)[0]),
    }
  }
  const database = {
    prepare: (sql) => prepare(sql),
    exec: (sql) => file.exec(sql),
    transaction: (work) => () => {
      file.exec('BEGIN')
      work()
      file.exec('COMMIT')
    },
  }
  migrate(database)
  return database
}

async function sumOf(path) {
  const hash = createHash('sha256')
  await pipeline(createReadStream(path), hash)
  return hash.digest('hex')
}

/** What the two sides of sending need of a device, and the number of the one video that it has saved. */
export function deviceWith({ file, saveFolder, name, kind, changed }) {
  const database = openDatabase()
  const history = new HistoryStore(database)
  const video = { id: 'fromthepc01', title: basename(file, '.mp4'), durationSeconds: 5 }
  history.add(video, { kind: 'compatible' }, file)
  const options = {
    history,
    pictures: new PictureStore(database, async () => null),
    settings: new SettingsStore(database, saveFolder),
    // It has no words below its video.
    texts: { description: () => undefined, putDescription: () => {} },
    devices: new DeviceStore(database),
    ...{ ownFolders: [], name, kind, sumOf, keepAwake: () => {}, changed },
  }
  return { options, id: history.list()[0].id }
}
