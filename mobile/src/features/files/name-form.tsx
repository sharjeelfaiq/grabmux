import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { NAME_NOTE, nameChoices, useNameExample } from '@shared/ui/files/name-choices'
import { MAX_VIDEO_NAME } from '@shared/facts/files/video-name'
import { useEffect } from 'react'
import { Button } from '../../ui/button'
import { Stack } from '../../ui/layout'
import { Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'

/** Another name for a video before it is saved. */
export function NameForm({ video, choices }: { video: Video; choices: Choices }) {
  const name = nameChoices(video, choices)
  const value = name?.value
  const { file, show } = useNameExample()
  useEffect(() => {
    if (value !== undefined) void show(video, value)
  }, [value, video, show])
  if (!name) return null
  return (
    <Stack>
      <Stack gap={6}>
        <Text isBold>Name</Text>
        <TextField
          accessibilityLabel="Name"
          multiline
          submitBehavior="blurAndSubmit"
          value={name.value}
          maxLength={MAX_VIDEO_NAME}
          onChangeText={name.change}
        />
      </Stack>
      {file && <Text>{`Name of the file: ${file}`}</Text>}
      <Text tone="muted">{NAME_NOTE}</Text>
      {name.reset && (
        <Button style={{ alignSelf: 'flex-start' }} onPress={name.reset}>
          Undo changes
        </Button>
      )}
    </Stack>
  )
}
