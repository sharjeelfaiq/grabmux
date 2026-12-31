// The packages of Rust inside rav1e and librsvg. Their Cargo.lock names each with its version and checksum.
import { readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { downloadChecked, isLicence, unpack, type Archive } from './ffmpeg-sources.ts'

export interface Crate extends Archive {
  name: string
  version: string
}

/** The packages of Rust in a Cargo.lock. Some of them only help to build. */
export function cratesIn(lock: string): Crate[] {
  const parts = lock.replaceAll('\r\n', '\n').split('[[package]]').slice(1)
  const crates = parts.flatMap((part) => {
    const value = (name: string) => new RegExp(`^${name} = "(.*)"`, 'm').exec(part)?.[1]
    const [name, version, sum] = ['name', 'version', 'checksum'].map(value)
    if (!name || !version) throw new Error(`Cargo.lock has an unknown entry: ${part.trim()}`)
    // The project itself is in the list too, without a source.
    if (!value('source')) return []
    if (!sum) throw new Error(`Cargo.lock has no checksum for ${name}`)
    const url = `https://static.crates.io/crates/${name}/${name}-${version}.crate`
    return [{ name, version, url, sum }]
  })
  if (crates.length === 0) throw new Error('Cargo.lock names no packages')
  return crates
}

/** Fetches a package, and reads its licence and the names of its licence texts. */
export async function openCrate(work: string, crate: Crate) {
  const { name, version } = crate
  const archive = await downloadChecked(crate)
  const target = await unpack(work, archive)
  const root = join(target, `${name}-${version}`)
  const licence = /^license = "(.*)"/m.exec(await readFile(join(root, 'Cargo.toml'), 'utf8'))?.[1]
  const texts = (await readdir(root)).filter(isLicence).map((file) => join(root, file))
  const title = `Rust package ${name} ${version} (${licence ?? 'see the text'})`
  return { title, texts, archive, close: () => rm(target, { recursive: true, force: true }) }
}
