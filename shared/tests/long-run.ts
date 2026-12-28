import { setImmediate as realImmediate } from 'node:timers'
import type { Backend } from '@shared/backend/backend'
import { linkTo } from '@shared/facts/sites/video-link'
import { beginWith, chance, isPrivate, note, world } from './made-up-programs'

// Eight hours of downloads in half a minute, for both apps. Programs, internet and clock are made up.
const HOURS = 8
const VIDEOS = 260
const MINUTE = 60_000
/** So many kinds of accidents are in made-up-programs.ts and below. */
const KINDS = 8

/** What differs between the tests of the two apps. */
interface App {
  /** Of the app that is open now. */
  backend: () => Backend
  /** Lets the made-up clock go on. */
  advance: (ms: number) => Promise<unknown>
  /** Everything ends in the middle of the work, and the app is opened again. */
  switchOff: () => Promise<void>
  /** What is in each saved file. */
  files: () => string[]
  /** In megabytes. */
  memory: () => number
}

/** How long it waits for the next program, in real time. A busy computer needs longer in between. */
const PATIENCE_MS = 100
const PATIENCE_IN_DOWNLOAD_MS = 3000

/**
 * Lets time pass. What Grabmux does with files between two programs takes real time, so the clock waits
 * for the next program. If none comes, there is nothing to do.
 */
async function pass({ advance, backend }: App, ms: number): Promise<void> {
  let isIdle = false
  for (let i = 0; i < ms; i += 1000) {
    await advance(1000)
    const begin = process.hrtime.bigint()
    while (!isIdle && world.running === 0) {
      await new Promise((done) => realImmediate(done))
      const waited = Number(process.hrtime.bigint() - begin) / 1e6
      isIdle = waited > (backend().isDownloading ? PATIENCE_IN_DOWNLOAD_MS : PATIENCE_MS)
    }
    if (world.running > 0) isIdle = false
  }
}

/** Somebody who looks now and then, and presses what Grabmux offers. */
async function lookAt(app: App) {
  if (!world.hasRoom && chance() < 0.2) world.hasRoom = true
  if (world.isBlocked && chance() < 0.1) world.isBlocked = false
  const backend = app.backend()
  let queue = await backend['queue:get']()
  if (!queue.isRunning && world.hasRoom && !world.isBlocked) {
    // The button is called "Try YouTube again".
    if (queue.stop) await backend['bot-check:forget']({ site: 'youtube' })
    queue = await backend['queue:start']()
  }
  for (const { id, state, failure } of queue.items) {
    if (state === 'failed' && failure !== 'private') await backend['queue:retry']({ id })
  }
  return queue
}

/** Answers with what a test has to compare. Nothing in it may be there twice, broken or missing. */
export async function liveThroughAccidents(app: App) {
  // Another number tries other accidents.
  beginWith(Number(process.env['GRABMUX_SEED'] ?? 20261227))
  const ids = Array.from({ length: VIDEOS }, (_, i) => `v${String(i + 1).padStart(10, '0')}`)
  for (let i = 0; i < ids.length; i += 100) {
    await app.backend()['queue:add-links']({ links: ids.slice(i, i + 100).map(linkTo) })
  }
  /** Once in each hour. */
  const used: number[] = []
  const start = Date.now()
  const isEnough = () =>
    Date.now() > start + HOURS * 60 * MINUTE &&
    Object.keys(world.happened).length === KINDS &&
    app.files().length > VIDEOS / 3
  // A slow computer gets less done in this time, and needs more of it.
  while (!isEnough() && Date.now() < start + 3 * HOURS * 60 * MINUTE) {
    await pass(app, 5 * MINUTE)
    await lookAt(app)
    if (app.backend().queue.runningTitle && chance() < 0.1) {
      note('switched off while saving')
      await app.switchOff()
    }
    if (Math.floor((Date.now() - start) / (60 * MINUTE)) >= used.length) used.push(app.memory())
  }
  const tooLittle = isEnough() ? null : { ...world.happened, files: app.files().length }

  Object.assign(world, { hasFaults: false, isBlocked: false, isOnline: true, hasRoom: true })
  let queue = await lookAt(app)
  const isBusy = () =>
    queue.items.some(({ state }) => state === 'waiting' || state === 'running') ||
    app.backend().keeping.isBusy
  for (let i = 0; i < 600 && isBusy(); i++) {
    await pass(app, MINUTE)
    queue = await lookAt(app)
  }
  const wanted = ids.filter((id) => !isPrivate(id))
  const history = await app.backend()['history:get']()
  const found = new Set(history.map(({ videoId }) => videoId))
  const states = new Map(queue.items.map(({ videoId, state }) => [videoId, state]))
  const files = app.files()
  return {
    /** What happened, if it was too little for a test. */
    tooLittle,
    lost: wanted.filter((id) => !found.has(id)),
    listedTwice: history.length - found.size,
    otherFiles: files.length - wanted.length,
    broken: files.filter((text) => text !== 'improved'),
    /** Private videos cannot be saved, and Grabmux has to say so. */
    unnamed: ids.filter((id) => isPrivate(id) && states.get(id) !== 'failed'),
    /** The first hour fills what is kept on purpose. */
    growth: used.at(-1)! / used[1]!,
    history,
  }
}
