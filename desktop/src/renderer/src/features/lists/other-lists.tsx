import type { ReactNode } from 'react'
import { create } from 'zustand'
import { FOLLOWING } from '@shared/ui/lists/follow-texts'
import { countNew, useKeptLists } from '@shared/ui/lists/kept-lists'
import { usePlannedList } from '@shared/ui/live/planned-list'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'
import { KeptLists } from './kept-lists'
import { PlannedVideos } from '@/features/live/planned'
import { Block } from '@/ui/rows/block'
import { Unfolded, unfolding } from '@/ui/rows/line'
import { LineButton } from '@/ui/line-button'
import { UnfinishedDownloads } from '@/features/downloads/unfinished-downloads'

type List = 'planned' | 'unfinished' | 'kept'

/** Which of them are unfolded, also after the user was somewhere else. */
const useOpenLists = create<Record<List, boolean>>(() => ({
  planned: false,
  unfinished: false,
  kept: false,
}))
export const openList = (list: List): void => useOpenLists.setState({ [list]: true })

interface Line {
  list: List
  name: string
  value: string
  content: ReactNode
}

/** Lists that are seldom looked at. */
export function useOtherLists(): Line[] {
  const planned = usePlannedList().rows.length
  const { items, problem } = useUnfinishedStore()
  const { rows, looking } = useKeptLists()
  const found = rows.reduce((all, { list }) => all + list.found, 0)
  const lines: Line[] = []
  if (planned > 0) {
    const content = <PlannedVideos />
    lines.push({ list: 'planned', name: 'Planned', value: `${planned}`, content })
  }
  if (items.length > 0 || problem) {
    const [name, value] = ['Unfinished downloads', `${items.length}`]
    lines.push({ list: 'unfinished', name, value, content: <UnfinishedDownloads /> })
  }
  // Always there, because nobody looks for what they have never seen.
  const value = looking
    ? 'Looking'
    : found > 0
      ? countNew(found)
      : `${rows.length || 'Nothing yet'}`
  lines.push({ list: 'kept', name: FOLLOWING, value, content: <KeptLists /> })
  return lines
}

/** One line for each, which unfolds where it stands. */
export function OtherLists({ lists }: { lists: Line[] }) {
  const isOpen = useOpenLists()
  return (
    <Block>
      {lists.map(({ list, name, value, content }) => (
        <section key={list} aria-label={name} className={unfolding(isOpen[list])}>
          <h2>
            <LineButton
              name={name}
              value={value}
              aria-expanded={isOpen[list]}
              onClick={() => useOpenLists.setState({ [list]: !isOpen[list] })}
            />
          </h2>
          {isOpen[list] && <Unfolded rows={content} />}
        </section>
      ))}
    </Block>
  )
}
