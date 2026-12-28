import { FUNCTIONS } from '@shared/facts/app/functions'
import { useAppStore } from '@shared/ui/app/app-store'
import { extraChoices, generalSubtitles, type ExtrasFor } from '@shared/ui/video/extra-choices'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Named, Stack } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Status, Text } from '../../ui/text'
import { useUnfolded } from '../../ui/unfolded'
import { Rows } from '../../ui/rows/group'

const choicesFor = (props: ExtrasFor) => extraChoices({ ...props, isPhone: true })

/** Small files that are saved beside the video, or without it. */
export const ExtraPicker = (props: ExtrasFor) => (
  <Rows>
    {choicesFor(props).rows.map(({ name, isChosen, toggle }) => (
      <Choice key={name} isMany isChosen={isChosen} onChoose={toggle}>
        <Text style={{ flex: 1 }}>{name}</Text>
      </Choice>
    ))}
  </Rows>
)

/** Stands where the qualities are, while no video is saved. */
export function OnlyExtras(props: ExtrasFor) {
  const { aloneText, withVideo } = choicesFor(props)
  return (
    <Stack>
      <Status>{aloneText}</Status>
      <Button style={{ alignSelf: 'flex-start' }} onPress={withVideo.choose}>
        {withVideo.name}
      </Button>
    </Stack>
  )
}

/** The same for every video of a list. */
export function ListExtras(props: ExtrasFor) {
  const [isOpen, setIsOpen] = useUnfolded()
  const settings = useAppStore((state) => state.settings)
  const { text } = choicesFor(props)
  const subtitles = generalSubtitles(props.choices, settings)
  return (
    <Stack gap={8}>
      <Button
        isSmall
        style={{ alignSelf: 'flex-start' }}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(!isOpen)}
      >
        {[FUNCTIONS.extras.name, text].filter(Boolean).join(': ')}
      </Button>
      {isOpen && <ExtraPicker {...props} />}
      {isOpen && subtitles && (
        <>
          <Named name="Language of the subtitles">
            <Select
              label="Language of the subtitles"
              value={subtitles.language.value}
              options={subtitles.language.options}
              onChange={subtitles.language.choose}
            />
          </Named>
          {subtitles.isAsked && (
            <Named name="Type of the subtitles">
              <Select
                label="Type of the subtitles"
                value={subtitles.format.value}
                options={subtitles.format.options}
                onChange={subtitles.format.choose}
              />
            </Named>
          )}
        </>
      )}
    </Stack>
  )
}
