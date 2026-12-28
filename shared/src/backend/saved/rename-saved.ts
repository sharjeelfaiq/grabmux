import { dirname } from 'node:path'
import { savedName } from '@platform/saving'
import { nameLength, nameRoom, SYSTEM } from '@platform/system'
import { shownTitle } from '@shared/facts/files/video-name'
import type { BackendOptions, RenameAnswer } from '@shared/backend/options'
import { NOT_THERE } from './saved-videos'
import { idForName, shortName } from '@shared/backend/files/file-name'

type RenameOptions = Pick<BackendOptions, 'history' | 'filesBeside' | 'renameFile'>
type Saved = ReturnType<BackendOptions['history']['list']>[number]

const WHY_NOT: Record<Extract<RenameAnswer, string>, string> = {
  missing: NOT_THERE,
  another:
    'Another file has this name now. Grabmux changes only the names of files that it saved itself.',
  refused: `${SYSTEM} did not let Grabmux change the name, so everything stays as it was. The file may be open in another program, or Grabmux may not change anything in its folder.`,
}
const NOT_KEPT =
  'Grabmux could not write down the new name, so everything stays as it was. The drive may be full.'
const NOT_FROM_HERE =
  'This entry came from another device, so Grabmux does not change its file. Change the name there.'

/** What subtitles have behind the name of their video, like ".en-auto.srt". */
const SUBTITLE = /^\.[\w-]+\.(srt|vtt|ass|lrc|txt)$/
/** Of a title that was shortened, so much has to be there to know it again. */
const ENOUGH = 8
/** For " (99)", the language of subtitles and the ending. */
const SPARE = 30

/**
 * The name of a file with another title in it. What stands around the title stays, like the channel, the
 * date and the ID.
 */
export function withOtherTitle(
  file: string,
  { before, after, id }: { before: string; after: string; id: string },
  folder: string,
): string {
  const ending = file.lastIndexOf(` [${id}]`)
  const named = ending < 0 ? file : file.slice(0, ending)
  const old = shortName(before, Infinity)
  let length = old.length
  while (length > ENOUGH && !named.includes(old.slice(0, length))) length--
  // The title is the last thing before the ID. What stands before it can have the same letters.
  const at = length > 0 ? named.lastIndexOf(old.slice(0, length)) : -1
  const start = at < 0 ? '' : file.slice(0, at)
  const rest = file.slice(at < 0 ? named.length : at + length)
  const room = nameRoom(folder) - nameLength(start) - nameLength(rest) - SPARE
  return `${start}${shortName(after, room)}${rest}`.trim() || id
}

/** Changes the name of a saved video with all of its files, or nothing. Answers with a problem or null. */
export async function renameSaved(
  options: RenameOptions,
  { id, name: wanted }: { id: number; name: string },
): Promise<string | null> {
  const { history } = options
  const item = history.list().find((item) => item.id === id)
  if (!item) return NOT_THERE
  if (item.isCopied) return NOT_FROM_HERE
  // Without one, it is called as on the site again.
  const name = wanted.trim() === item.title ? undefined : wanted.trim() || undefined
  const quality = { ...item.quality, name }
  const titles = { before: shownTitle(item), after: name ?? item.title }
  if (titles.before === titles.after) return null
  // Its files are called like the chapters, and only their folder like the video.
  if (item.files && item.quality.split) {
    history.rename(id, { ...item, quality })
    return null
  }
  const changed = await renameFiles(options, item, titles)
  if (typeof changed === 'string') return changed
  try {
    const files = item.files?.map((one) => ({ ...one, file: changed.nameOf(one.file) }))
    history.rename(id, { quality, file: changed.nameOf(item.file), files })
    return null
  } catch {
    await changed.undo()
    return NOT_KEPT
  }
}

async function renameFiles(
  { filesBeside, renameFile }: RenameOptions,
  { videoId, file, files, finishedAt }: Saved,
  titles: { before: string; after: string },
) {
  const about = { ...titles, id: idForName(videoId) }
  const base = savedName(file)
  const beside = (await filesBeside(file))
    .filter((one) => SUBTITLE.test(one.name.slice(base.length)))
    .map((one) => one.file)
  const done: { from: string; to: string }[] = []
  const nameOf = (file: string) => done.find(({ from }) => from === file)?.to ?? file
  const undo = async () => {
    for (const { from, to } of done.reverse()) await renameFile(to, finishedAt, savedName(from))
  }
  const change = async (from: string, name: string) => {
    const answer = await renameFile(from, finishedAt, name)
    if (typeof answer === 'string') return answer
    done.push({ from, to: answer.file })
    return null
  }
  const otherName = (one: string) => withOtherTitle(savedName(one), about, dirname(one))

  const problem = await change(file, otherName(file))
  if (problem) return WHY_NOT[problem]
  const newBase = savedName(nameOf(file))
  const listed = files?.map((one) => one.file) ?? []
  for (const one of new Set([...listed, ...beside])) {
    if (one === file) continue
    const old = savedName(one)
    // Players find subtitles only if they are called exactly like the video, also with its number.
    const name = old.startsWith(base) ? newBase + old.slice(base.length) : otherName(one)
    const problem = await change(one, name)
    // Only the video itself has to be there.
    if (problem && problem !== 'missing') {
      await undo()
      return WHY_NOT[problem]
    }
  }
  return { undo, nameOf }
}
