// yt-dlp.exe contains mutagen, which is under the GPL. This finds the source code of exactly the version in there.
import { download, type Archive } from './ffmpeg-sources.ts'

interface Mutagen extends Archive {
  version: string
}

/** The list that yt-dlp's build installs from has the version and checksums, and `uv.lock` the address. */
export async function findMutagen(ytDlp: string): Promise<Mutagen> {
  const read = async (file: string) =>
    (await download(`https://raw.githubusercontent.com/yt-dlp/yt-dlp/${ytDlp}/${file}`)).toString()
  const [installed, lock] = await Promise.all([
    read('bundle/requirements/default.txt'),
    read('uv.lock'),
  ])
  const [pinned, version] = /^mutagen==([\w.]+)(?:.*\\\r?\n)*.*/m.exec(installed) ?? []
  const entry = lock.split('[[package]]').find((part) => /^name = "mutagen"/m.test(part))
  const [, url, sum] =
    /^sdist = \{ url = "([^"]+)", hash = "sha256:([\da-f]{64})"/m.exec(entry ?? '') ?? []
  if (!version || !pinned || !url || !sum) throw new Error(`yt-dlp ${ytDlp} names no mutagen`)
  if (!url.endsWith(`/mutagen-${version}.tar.gz`) || !pinned.includes(sum)) {
    throw new Error(`yt-dlp ${ytDlp} names two versions of mutagen`)
  }
  return { version, url, sum }
}
