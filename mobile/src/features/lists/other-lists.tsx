import { FOLLOWING } from '@shared/ui/lists/follow-texts'
import { countNew, useKeptLists } from '@shared/ui/lists/kept-lists'
import { usePlannedList } from '@shared/ui/live/planned-list'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'
import { openExtra } from '../app/place-store'
import { Rows } from '../../ui/rows/group'
import { LineButton } from '../../ui/rows/line-button'

/** Lists that are seldom looked at. Each has one line here and a page of its own. */
export function OtherLists() {
  const planned = usePlannedList().rows.length
  const { items, problem } = useUnfinishedStore()
  const { rows, looking } = useKeptLists()
  const found = rows.reduce((all, { list }) => all + list.found, 0)
  const lines = [
    planned > 0 && (
      <LineButton
        key="planned"
        name="Planned"
        value={`${planned}`}
        onPress={() => openExtra('planned')}
      />
    ),
    (items.length > 0 || problem) && (
      <LineButton
        key="unfinished"
        name="Unfinished downloads"
        value={`${items.length}`}
        onPress={() => openExtra('unfinished')}
      />
    ),
    // Always there, because nobody looks for what they have never seen.
    <LineButton
      key="lists"
      name={FOLLOWING}
      value={looking ? 'Looking' : found > 0 ? countNew(found) : `${rows.length || 'Nothing yet'}`}
      onPress={() => openExtra('lists')}
    />,
  ]
  return <Rows>{lines}</Rows>
}
