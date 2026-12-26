import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { SPLIT_LABEL, splitChoices, WHOLE_LABEL } from '@shared/ui/split-choices'
import { Switch } from '@/components/ui/switch'
import { Tick } from '@/components/ui/tick'

interface SplitPickerProps {
  video: Video
  choices: Choices
}

/** Saves one file for each chapter. Shows nothing for a video without chapters. */
export function SplitPicker({ video, choices }: SplitPickerProps) {
  const split = splitChoices(video, choices)
  if (!split) return null
  const { isOn, turn, note, chapters, keepsWhole, keepWhole, problem, summary } = split
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-semibold">{SPLIT_LABEL}</p>
          <p className="text-sm text-muted-foreground">{note}</p>
        </div>
        <Switch label={SPLIT_LABEL} isOn={isOn} onChange={turn} />
      </div>
      {isOn && (
        <>
          <ul aria-label="Chapters" className="divide-y divide-border border-y border-border">
            {chapters.map(({ key, title, length, isChosen, toggle }) => (
              <li key={key}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
                  <Tick checked={isChosen} onChange={toggle} />
                  <span className="min-w-0 flex-1 wrap-anywhere">{title}</span>{' '}
                  <span className="text-sm text-muted-foreground tabular-nums">{length}</span>
                </label>
              </li>
            ))}
          </ul>
          <label className="flex cursor-pointer items-center gap-3">
            <Tick checked={keepsWhole} onChange={keepWhole} />
            {WHOLE_LABEL}
          </label>
          {problem && (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          )}
          {summary && <p role="status">{summary}</p>}
        </>
      )}
    </div>
  )
}
