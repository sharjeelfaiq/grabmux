import type { HistoryList } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { formatBytes } from '@shared/common/format-bytes'
import { countFiles } from '@shared/facts/parts/split'
import type { NotDeleted } from '@shared/saved-api'
import { words } from '@shared/ui/common/words'

/** What the user has to know before files are deleted. */
export function deleteTexts(items: HistoryList) {
  const there = items.reduce(
    (sum, { files }) => sum + (files?.filter(({ bytes }) => bytes !== null).length ?? 1),
    0,
  )
  const all = formatBytes(items.reduce((sum, { bytes }) => sum + (bytes ?? 0), 0))
  const what = there === 1 ? 'file' : 'files'
  const size = there > 1 ? `${countFiles(there)}, ${all}` : all
  const [first] = items
  const isOne = items.length === 1
  return {
    title: there === 1 ? 'Delete this file?' : `Delete these ${there} files?`,
    name: `${isOne ? first!.title : countVideos(items.length)} (${size})`,
    note: `${there === 1 ? words.deletedFile : words.deletedFiles} ${isOne ? 'The video also leaves' : 'The videos also leave'} this list.`,
    keep: `Keep the ${what}`,
    delete: `Delete the ${what}`,
  }
}

/** So many titles are named. A line with hundreds of them helps nobody. */
const NAMED = 3

/** Which files are still there after deleting, and why. Null if all are gone. */
export function notDeletedText(items: HistoryList, stay: readonly NotDeleted[]): string | null {
  const [only] = stay
  if (!only) return null
  if (items.length === 1) return only.problem
  const titles = new Map(items.map(({ id, title }) => [id, title]))
  const reasons = [...new Set(stay.map(({ problem }) => problem))]
  const lines = reasons.map((problem) => {
    const list = stay.filter((one) => one.problem === problem)
    const named = list.slice(0, NAMED).map(({ id }) => `“${titles.get(id)}”`)
    const others = list.length - named.length
    const all = others > 0 ? [...named, `${others} more`] : named
    return `${all.join(', ')}: ${problem}`
  })
  const count = stay.length === 1 ? '1 of them was' : `${stay.length} of them were`
  return `${countVideos(items.length - stay.length)} deleted, ${count} not. ${lines.join(' ')}`
}
