import { open, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'

const RESERVED = /^(con|prn|aux|nul|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3])$/i
const MAX_NAME = 200
// Many Windows programs cannot open paths of 260 characters or more.
const MAX_PATH = 255

/**
 * Builds "Title [id]" so that Windows accepts it in the given folder. Files with the
 * same name and a longer ending need extra room.
 */
export function safeFileName(title: string, id: string, folder: string, extraRoom = 0): string {
  const suffix = ` [${id}]`
  // Leaves room for " (99)" and the file type.
  const room = Math.min(MAX_NAME, MAX_PATH - folder.length - 1) - suffix.length - 10 - extraRoom

  const clean = title
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  let name = ''
  for (const { segment } of new Intl.Segmenter().segment(clean)) {
    if (name.length + segment.length > Math.max(room, 0)) break
    name += segment
  }
  name = name.replace(/[. ]+$/, '')
  if (RESERVED.test(name.split('.')[0]?.trim() ?? '')) name = `_${name}`
  return name ? `${name}${suffix}` : id
}

/** Moves a file into a folder under a free name and never replaces a file. */
export async function moveWithoutOverwriting(
  source: string,
  folder: string,
  name: string,
  extension: string,
): Promise<string> {
  for (let copy = 1; copy < 1000; copy++) {
    const target = join(folder, `${name}${copy === 1 ? '' : ` (${copy})`}${extension}`)
    try {
      // Creating the file first claims the name, even if two downloads finish together.
      await (await open(target, 'wx')).close()
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue
      throw error
    }
    try {
      await rename(source, target)
      return target
    } catch (error) {
      await rm(target, { force: true })
      throw error
    }
  }
  throw new Error(`Too many files are already named ${name}`)
}
