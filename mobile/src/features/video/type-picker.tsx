import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { CODEC_NOTE, moreChoices, VERSIONS_NOTE } from '@shared/ui/video/picture-choices'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Connected } from '../../ui/connected'
import { Select } from '../../ui/select'
import { Status, Text } from '../../ui/text'
import { useUnfolded } from '../../ui/unfolded'
import { Rows } from '../../ui/rows/group'

interface TypePickerProps {
  video: Video
  choices: Choices
}

/** The type of the file and of the picture in it. It shows only what this video has. */
export function TypePicker({ video, choices }: TypePickerProps) {
  const [isOpen, setIsOpen] = useUnfolded()
  const more = moreChoices(video, choices)
  const { codecs, ticks, versions } = more
  return (
    <>
      {more.containers && (
        <>
          <Connected
            label="File type"
            choices={more.containers}
            chosen={choices.container}
            onChange={choices.chooseContainer}
          />
          <Note>{more.containerNote}</Note>
        </>
      )}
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
      {ticks.length > 0 && (
        <Rows>
          {ticks.map(({ label, isChosen, toggle }) => (
            <Choice key={label} isMany isChosen={isChosen} onChoose={toggle}>
              <Text style={{ flex: 1 }}>{label}</Text>
            </Choice>
          ))}
        </Rows>
      )}
      {more.problem && <Status>{more.problem}</Status>}
      {more.saves && <Status>{more.saves}</Status>}
      {versions.length > 0 && !isOpen && (
        <Button onPress={() => setIsOpen(true)}>Show all versions</Button>
      )}
      {isOpen && (
        <>
          <Note>{VERSIONS_NOTE}</Note>
          <Rows accessibilityLabel="All versions">
            {versions.map(({ id, name, size, isChosen, choose }) => (
              <Choice key={id} isChosen={isChosen} onChoose={choose}>
                <Text style={{ flex: 1 }}>{name}</Text>
                <Text size="small" tone="muted">
                  {size}
                </Text>
              </Choice>
            ))}
          </Rows>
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
