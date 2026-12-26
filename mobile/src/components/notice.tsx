import { Button } from '../ui/button'
import { Stack } from '../ui/layout'
import { Text } from '../ui/text'

interface NoticeProps {
  text: string
  rule: string
  button: string
  onAgree: () => void
}

/** Stands in the place of the video until the user has read it. */
export function Notice({ text, rule, button, onAgree }: NoticeProps) {
  return (
    <Stack>
      <Text tone="muted">{text}</Text>
      <Text isBold>{rule}</Text>
      <Button style={{ alignSelf: 'flex-start' }} onPress={onAgree}>
        {button}
      </Button>
    </Stack>
  )
}
