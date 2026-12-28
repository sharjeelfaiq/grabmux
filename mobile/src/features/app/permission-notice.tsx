import { useAppStore } from '@shared/ui/app/app-store'
import { offerCopiedLink } from '@shared/ui/sites/copied-link'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Text } from '../../ui/text'

/** Shown until the user has confirmed it once. */
export function PermissionNotice() {
  const { settings, confirmNotice } = useAppStore()
  if (!settings || settings.noticeRead) return null
  return (
    <View
      accessibilityLabel="Before you start"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: -8 }}
    >
      <Text size="small" style={{ flex: 1 }}>
        Download only videos you own or have permission to save. Copyright and the terms of the site
        still apply.
      </Text>
      <Button variant="plain" onPress={() => void confirmNotice().then(offerCopiedLink)}>
        I understand
      </Button>
    </View>
  )
}
