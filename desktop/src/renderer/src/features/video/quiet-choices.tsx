import { Block, ROW } from '@/ui/rows/block'
import { Quiet } from '@/ui/progress'
import { cn } from '@/lib/utils'

/** So wide are the name and the size of the qualities that most videos have. */
const QUALITIES = [
  [160, 54],
  [110, 60],
  [52, 60],
  [44, 60],
  [48, 54],
  [200, 60],
] as const

const LINE = cn(ROW, 'on-row flex min-h-12 items-center justify-between gap-6 px-4')

/** Where Video, Audio only, the qualities and Options will be. */
export const QuietChoices = () => (
  <div aria-hidden className="flex shrink-0 flex-col gap-3">
    <div className="h-10 rounded-[20px] bg-muted" />
    <Block>
      {QUALITIES.map(([name, size]) => (
        <div key={name} className={LINE}>
          <Quiet width={name} />
          <Quiet width={size} />
        </div>
      ))}
    </Block>
    <Block className="mt-1">
      <div className={LINE}>
        <Quiet width={70} />
        <Quiet width={150} />
      </div>
    </Block>
  </div>
)
