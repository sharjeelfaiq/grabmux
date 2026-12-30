import { useId, useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import type { PictureCodec } from '@shared/facts/video/picture'
import type { Choices } from '@shared/ui/video/choices'
import { CODEC_NOTE, moreChoices, VERSIONS_NOTE } from '@shared/ui/video/picture-choices'
import { BLOCK, Block } from '@/ui/rows/block'
import { Button } from '@/ui/button'
import { NativeSelect } from '@/ui/native-select'
import { Radio, TickRow } from '@/ui/choice'
import { Connected } from '@/ui/connected'

interface TypePickerProps {
  video: Video
  choices: Choices
}

/** The type of the file and of the picture in it. It shows only what this video has. */
export function TypePicker({ video, choices }: TypePickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const more = moreChoices(video, choices)
  const { codecs, ticks, containers, containerNote, problem, saves, versions } = more
  return (
    <>
      {containers && (
        <div className="space-y-2">
          <Connected
            label="File type"
            choices={containers}
            chosen={choices.container}
            onChange={choices.chooseContainer}
          />
          <Note>{containerNote}</Note>
        </div>
      )}
      {codecs && (
        <label className="grid gap-2">
          <span className="font-semibold">Type of the picture</span>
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
        </label>
      )}
      {ticks.length > 0 && (
        <Block className="shrink-0">
          {ticks.map(({ label, isChosen, toggle }) => (
            <TickRow key={label} checked={isChosen} onChange={toggle}>
              {label}
            </TickRow>
          ))}
        </Block>
      )}
      {problem && <p role="status">{problem}</p>}
      {saves && <p role="status">{saves}</p>}
      {versions.length > 0 && !isOpen && (
        <Button className="self-start" onClick={() => setIsOpen(true)}>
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
      <ul aria-label="All versions" className={`unfolds shrink-0 ${BLOCK}`}>
        {versions.map((version) => (
          <li key={version.id}>
            <Radio name={name} isChosen={version.isChosen} onChoose={version.choose}>
              <span className="min-w-0 flex-1">{version.name}</span>{' '}
              <span className="text-sm text-muted-foreground tabular-nums">{version.size}</span>
            </Radio>
          </li>
        ))}
      </ul>
    </>
  )
}

const Note = ({ children }: { children: ReactNode }) => (
  <span className="text-sm text-muted-foreground">{children}</span>
)
