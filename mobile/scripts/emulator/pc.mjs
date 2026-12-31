// A PC for the tests of sending: the real side of the Windows app, with its door and certificate, but
// without a window. It writes each state as a line of JSON, and does what it reads: "open", "yes" or "no".
//   node scripts/emulator/pc.mjs <save folder> <file to send>
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { basename, extname, join } from 'node:path'
import { createInterface } from 'node:readline'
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
const load = (path) => import(pathToFileURL(join(top, path)).href)
const [
  { migrate },
  { DeviceStore },
  { HistoryStore },
  { PictureStore },
  { SettingsStore },
  { PcSide },
  { newIdentity },
  { openDoor },
] = await Promise.all([
  ...['migrate', 'devices', 'history', 'pictures', 'settings'].map((name) =>
    load(`shared/src/backend/database/${name}.ts`),
  ),
  load('shared/src/backend/send/pc-side.ts'),
  ...['certificate', 'door'].map((name) => load(`desktop/src/main/send/${name}.ts`)),
])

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

const [saveFolder, file] = process.argv.slice(2)
const say = (what) => console.log(JSON.stringify(what))
const database = openDatabase()
const history = new HistoryStore(database)
const video = { id: 'fromthepc01', title: basename(file, '.mp4'), durationSeconds: 5 }
history.add(video, { kind: 'compatible' }, file)
const { id } = history.list()[0]
const identity = newIdentity()
const pc = new PcSide(
  {
    history,
    pictures: new PictureStore(database, async () => null),
    settings: new SettingsStore(database, saveFolder),
    // It has no words below its video.
    texts: { description: () => undefined, putDescription: () => {} },
    devices: new DeviceStore(database),
    ownFolders: [],
    name: 'Test PC',
    sumOf: async (path) => {
      const hash = createHash('sha256')
      await pipeline(createReadStream(path), hash)
      return hash.digest('hex')
    },
    keepAwake: () => {},
    changed: say,
  },
  // The emulator reaches this computer at 10.0.2.2.
  (side) => openDoor(side, { identity: async () => identity, test: { host: '127.0.0.1' } }),
)

createInterface({ input: process.stdin }).on('line', async (line) => {
  if (line === 'open') say(await pc.open({ ids: [id] }))
  else pc.answer(line === 'yes')
})
say({ step: 'ready' })
