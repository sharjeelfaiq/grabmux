import { useId, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import { missingResolutionMessage, type QualityChoice } from '@shared/quality'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { heldBackText, READ_WITHOUT_SIGN_IN } from '@shared/ui/held-back'
import { soundNote } from '@shared/ui/settings-choices'
import { estimatedBytes, shownResolution, sizeText } from '@shared/ui/size-text'
import { useVideoStore } from '@shared/ui/video-store'
import { cn } from '@/lib/utils'

interface QualityPickerProps {
  video: Video
  choice: QualityChoice
  onChange: (choice: QualityChoice) => void
}

export function QualityPicker({ video, choice, onChange }: QualityPickerProps) {
  const name = useId()
  const { qualities, compatible, audio, hasPicture } = video
  const { wanted, used } = shownResolution(video, choice)
  const best = qualities[0]

  const option = (kind: QualityChoice['kind'], next: QualityChoice) => ({
    name,
    checked: choice.kind === kind,
    onSelect: () => onChange(next),
  })

  return (
    <fieldset>
      <legend className="pb-2 font-semibold">Quality</legend>
      <div className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
        {hasPicture && (
          <Choice {...option('best', { kind: 'best' })} size={sizeText(best?.estimatedBytes)}>
            Best quality {best && <Note>{best.label}</Note>}
          </Choice>
        )}
        {used !== undefined && (
          <Choice
            {...option('resolution', { kind: 'resolution', resolution: used })}
            size={
              <NativeSelect
                aria-label="Resolution"
                value={used}
                onChange={(event) =>
                  onChange({ kind: 'resolution', resolution: Number(event.target.value) })
                }
              >
                {qualities.map(({ resolution, label, estimatedBytes }) => (
                  <option key={resolution} value={resolution}>
                    {label} ({sizeText(estimatedBytes)})
                  </option>
                ))}
              </NativeSelect>
            }
          >
            Choose a resolution
          </Choice>
        )}
        {hasPicture && (
          <Choice
            {...option('compatible', { kind: 'compatible' })}
            size={sizeText(compatible?.estimatedBytes)}
          >
            Plays anywhere {compatible && <Note>{compatible.label}</Note>}
          </Choice>
        )}
        {audio && (
          <Choice
            {...option('audio', { kind: 'audio' })}
            size={sizeText(
              choice.kind === 'audio' ? estimatedBytes(video, choice) : audio.estimatedBytes,
            )}
          >
            Audio only <Note>{soundNote(choice)}</Note>
          </Choice>
        )}
      </div>
      {choice.kind === 'resolution' && used !== undefined && used !== wanted && (
        <p role="status" className="mt-2">
          {missingResolutionMessage(wanted, used)}
        </p>
      )}
      {!hasPicture && (
        <p role="status" className="mt-2">
          This post has photos. Grabmux saves only its sound.
        </p>
      )}
      {video.heldBack && (
        <div role="status" className="mt-2 space-y-1">
          <p>{heldBackText(video.heldBack)}</p>
          {video.heldBack === 'signed-in' && (
            <Button variant="outline" onClick={useVideoStore.getState().readWithoutSignIn}>
              {READ_WITHOUT_SIGN_IN}
            </Button>
          )}
        </div>
      )}
      {video.isPartlyProtected && (
        <p className="mt-2 text-muted-foreground">
          Some versions of this video are copy-protected. Grabmux does not save those, so a quality
          that you see on YouTube may be missing here.
        </p>
      )}
    </fieldset>
  )
}

interface ChoiceProps {
  name: string
  checked: boolean
  onSelect: () => void
  /** The size as text, or a control that shows it. */
  size: ReactNode
  children: ReactNode
}

function Choice({ name, checked, onSelect, size, children }: ChoiceProps) {
  return (
    <div className={cn('flex min-h-11 items-center gap-3 px-4 py-1', checked && 'bg-signal-pale')}>
      <label className="flex flex-1 items-center gap-3 py-2">
        <input
          type="radio"
          name={name}
          checked={checked}
          onChange={onSelect}
          className="size-4.5 accent-mark"
        />
        <span>{children}</span>
      </label>
      <span className="shrink-0 tabular-nums">{size}</span>
    </div>
  )
}

const Note = ({ children }: { children: ReactNode }) => (
  <span className="ml-1 text-sm text-muted-foreground">{children}</span>
)
