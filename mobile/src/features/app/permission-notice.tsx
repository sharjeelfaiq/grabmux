import { useAppStore } from '@shared/ui/app/app-store'
import { offerCopiedLink } from '@shared/ui/sites/copied-link'
import { Button } from '../../ui/button'
import { Notice, Stack } from '../../ui/layout'
import { Text } from '../../ui/text'

/** Shown until the user has confirmed it once. */
export function PermissionNotice() {
  const { settings, confirmNotice } = useAppStore()
  if (!settings || settings.noticeRead) return null
  return (
    <Stack accessibilityLabel="Before you start">
      <Notice>
        <Text>
          Download only videos you own or have permission to save. Copyright and the terms of the
          site still apply.
        </Text>
      </Notice>
      <Button variant="default" isLarge onPress={() => void confirmNotice().then(offerCopiedLink)}>
        I understand
      </Button>
    </Stack>
  )
}
