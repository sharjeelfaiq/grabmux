import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { SPLIT_LABEL, splitChoices, WHOLE_LABEL } from '@shared/ui/parts/split-choices'
import { Block, BLOCK, RowBox } from '@/ui/block'
import { Switch } from '@/ui/switch'
import { TickRow } from '@/ui/choice'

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
      <Block>
        <RowBox className="flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold">{SPLIT_LABEL}</p>
            <p className="text-sm text-muted-foreground">{note}</p>
          </div>
          <Switch label={SPLIT_LABEL} isOn={isOn} onChange={turn} />
        </RowBox>
      </Block>
      {isOn && (
        <>
          <ul aria-label="Chapters" className={BLOCK}>
            {chapters.map(({ key, title, length, isChosen, toggle }) => (
              <li key={key}>
                <TickRow checked={isChosen} onChange={toggle}>
                  <span className="min-w-0 flex-1 wrap-anywhere">{title}</span>{' '}
                  <span className="text-sm text-muted-foreground tabular-nums">{length}</span>
                </TickRow>
              </li>
            ))}
          </ul>
          <TickRow checked={keepsWhole} onChange={keepWhole}>
            {WHOLE_LABEL}
          </TickRow>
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
