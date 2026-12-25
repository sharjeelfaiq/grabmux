import type { CSSProperties } from 'react'
import type { DownloadStep } from '@shared/api'
import { joiningSteps, stepName, type JoiningLinesProps } from '@shared/ui/progress-text'
import { cn } from '@/lib/utils'

const [LEFT, RIGHT] = [12, 700]
const WIDTH = 690

/** As in the logo: the picture and the sound arrive apart and become one file. */
export function JoiningLines(props: JoiningLinesProps) {
  const { isSoundOnly, hasSubtitles } = props
  const height = isSoundOnly ? 56 : 126
  const joint = isSoundOnly || hasSubtitles ? 400 : 480
  const curve = (y: number) =>
    `M${LEFT} ${y}H${joint - 100}C${joint - 50} ${y} ${joint - 50} 75 ${joint} 75`
  const joined = isSoundOnly ? 40 : 75
  const lines: { step: DownloadStep; y: number; path: string }[] = isSoundOnly
    ? [{ step: 'audio', y: joined, path: `M${LEFT} ${joined}H${joint}` }]
    : [
        { step: 'video', y: 40, path: curve(40) },
        { step: 'audio', y: 110, path: curve(110) },
      ]
  const last = `M${joint} ${joined}H${RIGHT}`
  const { current, lastSteps, filled, lastFilled } = joiningSteps(props)
  const fills = [
    ...lines.map(({ step, path }) => ({ path, percent: filled(step) })),
    // These steps are short and tell no percentage, so the line only reaches their name.
    { path: last, percent: lastFilled },
  ]
  const above = (y: number): CSSProperties => ({ bottom: `${((height - y + 16) / height) * 100}%` })
  const from = (x: number) => `${((x - LEFT + 1) / WIDTH) * 100}%`
  const label = (step: DownloadStep, style: CSSProperties, className?: string) => (
    <li
      key={step}
      aria-current={step === current ? 'step' : undefined}
      style={style}
      className={cn(
        'absolute text-[13px] leading-none md:text-sm',
        step === current ? 'font-semibold' : 'text-muted-foreground',
        className,
      )}
    >
      {stepName(step)}
    </li>
  )

  return (
    <div className="relative">
      <svg
        aria-hidden
        viewBox={`${LEFT - 1} 0 ${WIDTH} ${height}`}
        fill="none"
        className="block w-full"
      >
        {['stroke-foreground', 'stroke-card'].map((stroke, inner) =>
          [...lines.map(({ path }) => path), last].map((path) => (
            <path key={path + stroke} d={path} className={stroke} strokeWidth={inner ? 16 : 20} />
          )),
        )}
        {fills
          .filter(({ percent }) => percent > 0)
          .map(({ path, percent }) => (
            <path
              key={path}
              d={path}
              pathLength={100}
              strokeDasharray={`${percent} 200`}
              strokeWidth={16}
              className="stroke-signal"
            />
          ))}
        {[...lines.map(({ y }) => `M${LEFT} ${y - 10}v20`), `M${RIGHT} ${joined - 10}v20`].map(
          (end) => (
            <path key={end} d={end} strokeWidth={2} className="stroke-foreground" />
          ),
        )}
      </svg>
      <ol>
        {lines.map(({ step, y }) => label(step, { ...above(y), left: 0 }))}
        {lastSteps.map((step, index) => {
          if (index === lastSteps.length - 1) return label(step, { ...above(joined), right: 0 })
          if (index === 0) return label(step, { ...above(joined), left: from(joint + 6) })
          const middle = { ...above(joined), left: from((joint + RIGHT) / 2) }
          return label(step, middle, '-translate-x-1/2')
        })}
      </ol>
    </div>
  )
}
