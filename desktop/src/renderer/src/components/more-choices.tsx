import { useId, useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import type { PictureCodec } from '@shared/picture'
import type { Choices } from '@shared/ui/choices'
import { isAlone } from '@shared/ui/extra-choices'
import { CODEC_NOTE, moreChoices, VERSIONS_NOTE } from '@shared/ui/picture-choices'
import { ExtraPicker } from '@/components/extra-picker'
import { SizeLimit } from '@/components/size-limit'
import { SplitPicker } from '@/components/split-picker'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { Tick } from '@/components/ui/tick'

interface MoreChoicesProps {
  video: Video
  choices: Choices
}

/** The step More choices. It shows only what this video has. */
export const MoreChoices = (props: MoreChoicesProps) => (
  <>
    {!isAlone(props.choices) && (
      <>
        {props.choices.quality.kind !== 'audio' && <PictureChoices {...props} />}
        <SplitPicker {...props} />
      </>
    )}
    <Named name="Also save">
      <ExtraPicker choices={props.choices} hasPicture={props.video.hasPicture} />
    </Named>
  </>
)

function PictureChoices({ video, choices }: MoreChoicesProps) {
  const [isOpen, setIsOpen] = useState(false)
  const { codecs, ticks, containers, containerNote, problem, saves, versions } = moreChoices(
    video,
    choices,
  )
  return (
    <>
      {containers && (
        <Named name="File type">
          <RadioChoices
            label="File type"
            choices={containers}
            chosen={choices.container}
            onChange={choices.chooseContainer}
          />
          <Note>{containerNote}</Note>
        </Named>
      )}
      <Named name="Largest size">
        <SizeLimit {...choices} />
      </Named>
      {codecs && (
        <Named name="Type of the picture">
          <NativeSelect
            aria-label="Type of the picture"
            value={codecs.value}
            onChange={({ target }) => codecs.choose(target.value as PictureCodec | '')}
          >
            {codecs.options.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <Note>{CODEC_NOTE}</Note>
        </Named>
      )}
      {ticks.map(({ label, isChosen, toggle }) => (
        <label key={label} className="flex cursor-pointer items-center gap-3">
          <Tick checked={isChosen} onChange={toggle} />
          {label}
        </label>
      ))}
      {problem && <p role="status">{problem}</p>}
      {saves && <p role="status">{saves}</p>}
      {versions.length > 0 && !isOpen && (
        <Button className="justify-self-start" onClick={() => setIsOpen(true)}>
          Show all versions
        </Button>
      )}
      {isOpen && <Versions versions={versions} />}
    </>
  )
}

function Versions({ versions }: Pick<ReturnType<typeof moreChoices>, 'versions'>) {
  const name = useId()
  return (
    <>
      <Note>{VERSIONS_NOTE}</Note>
      <ul aria-label="All versions" className="divide-y divide-border border-y border-border">
        {versions.map((version) => (
          <li key={version.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
              <input
                type="radio"
                name={name}
                checked={version.isChosen}
                onChange={version.choose}
                className="size-5 accent-foreground"
              />
              <span className="min-w-0 flex-1">{version.name}</span>{' '}
              <span className="text-sm text-muted-foreground tabular-nums">{version.size}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
)

const Named = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="space-y-2">
    <p aria-hidden className="font-semibold">
      {name}
    </p>
    {children}
  </div>
)
