import { useAppStore } from '@shared/ui/app-store'
import { offerCopiedLink } from '@shared/ui/copied-link'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Text } from '../ui/text'

/** Shown until the user has confirmed it once. Small beside the choices for a video. */
export function PermissionNotice({ isSmall }: { isSmall?: boolean }) {
  const colours = useColours()
  const { settings, confirmNotice } = useAppStore()
  if (!settings || settings.noticeRead) return null
  return (
    <View
      accessibilityLabel="Before you start"
      style={[
        { gap: 10 },
        isSmall
          ? {
              marginBottom: 8,
              paddingBottom: 10,
              borderBottomWidth: 1,
              borderBottomColor: colours.border,
            }
          : {
              marginTop: 24,
              padding: 16,
              borderWidth: 1,
              borderRadius: 4,
              borderColor: colours.border,
              backgroundColor: colours.muted,
            },
      ]}
    >
      <Text isBold size={isSmall ? 'small' : 'large'}>
        Download only videos you own or have permission to save.
      </Text>
      <Text tone="muted" size={isSmall ? 'small' : 'normal'}>
        Copyright and the terms of the site still apply to everything you save with Grabmux.
      </Text>
      {!isSmall && (
        <Text tone="muted">
          The quickest way to save a video: tap Share in the app where you watch it, and choose
          Grabmux. You can also copy its link and open Grabmux, which fills it in. Android then
          tells you that Grabmux read what you copied.
        </Text>
      )}
      <Button
        style={{ alignSelf: 'flex-start' }}
        onPress={() => void confirmNotice().then(offerCopiedLink)}
      >
        I understand
      </Button>
    </View>
  )
}
