import { moveWithoutOverwriting } from '@platform/saving'
import { nameLength, nameRoom } from '@platform/system'
import { shortName } from './file-name'

/** Room for " (99)" and the ending. */
const REST_OF_NAME = 12

/**
 * Moves complete files that came from elsewhere into a folder under their names, and never replaces a file. Each one
 * is added to "placed" as soon as it is there, so that after an error the caller knows which ones are.
 */
export async function placeFiles(
  files: readonly { path: string; /** With its ending. */ name: string; title: string }[],
  folder: string,
  placed: { title: string; file: string }[],
): Promise<void> {
  for (const { path, name, title } of files) {
    const ending = /\.[^.]+$/.exec(name)![0]
    const room = nameRoom(folder) - nameLength(ending) - REST_OF_NAME
    const plain = shortName(name.slice(0, -ending.length), room) || 'Video'
    placed.push({ title, file: await moveWithoutOverwriting(path, folder, plain, ending) })
  }
}
