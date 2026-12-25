import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { isAlone } from '@shared/ui/extra-choices'
import { CODEC_NOTE, moreChoices, VERSIONS_NOTE } from '@shared/ui/picture-choices'
import { useState } from 'react'
import { Button } from '../ui/button'
import { Choice, RadioChoices } from '../ui/choice'
import { Lines } from '../ui/layout'
import { Select } from '../ui/select'
import { Status, Text } from '../ui/text'
import { ExtraPicker } from './extra-picker'
import { SizeLimit } from './size-limit'
import { SplitPicker } from './split-picker'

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
    <Text isBold>Also save</Text>
    <ExtraPicker choices={props.choices} hasPicture={props.video.hasPicture} />
  </>
)

function PictureChoices({ video, choices }: MoreChoicesProps) {
  const [isOpen, setIsOpen] = useState(false)
  const more = moreChoices(video, choices)
  const { codecs, ticks, versions } = more
  return (
    <>
      {more.containers && (
        <>
          <Text isBold>File type</Text>
          <RadioChoices
            label="File type"
            choices={more.containers}
            chosen={choices.container}
            onChange={choices.chooseContainer}
          />
          <Note>{more.containerNote}</Note>
        </>
      )}
      <Text isBold>Largest size</Text>
      <SizeLimit {...choices} />
      {codecs && (
        <>
          <Text isBold>Type of the picture</Text>
          <Select
            label="Type of the picture"
            value={codecs.value}
            options={codecs.options}
            onChange={codecs.choose}
          />
          <Note>{CODEC_NOTE}</Note>
        </>
      )}
      {ticks.map(({ label, isChosen, toggle }) => (
        <Choice key={label} isMany isChosen={isChosen} onChoose={toggle}>
          <Text style={{ flex: 1 }}>{label}</Text>
        </Choice>
      ))}
      {more.problem && <Status>{more.problem}</Status>}
      {more.saves && <Status>{more.saves}</Status>}
      {versions.length > 0 && !isOpen && (
        <Button onPress={() => setIsOpen(true)}>Show all versions</Button>
      )}
      {isOpen && (
        <>
          <Note>{VERSIONS_NOTE}</Note>
          <Lines accessibilityLabel="All versions">
            {versions.map(({ id, name, size, isChosen, choose }) => (
              <Choice key={id} isChosen={isChosen} onChoose={choose}>
                <Text style={{ flex: 1 }}>{name}</Text>
                <Text size="small" tone="muted">
                  {size}
                </Text>
              </Choice>
            ))}
          </Lines>
        </>
      )}
    </>
  )
}

const Note = ({ children }: { children: string }) => (
  <Text size="small" tone="muted">
    {children}
  </Text>
)
