import { APP_NAME } from '@shared/app-info'
import { pageAbove, useAppStore } from '@shared/ui/app-store'
import { percentOf, shortProgressText } from '@shared/ui/progress-text'
import { useRunningNow } from '@shared/ui/running-now'
import { Pressable, View } from 'react-native'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Logo } from '../ui/logo'
import { Heading, Text } from '../ui/text'

const LINE = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  paddingHorizontal: 16,
  paddingVertical: 6,
} as const

/** Above the videos. */
export function Brand() {
  const openPage = useAppStore((state) => state.openPage)
  return (
    <View style={LINE}>
      <Logo size={32} />
      <Heading style={{ flex: 1, fontSize: 19, lineHeight: 24 }} maxFontSizeMultiplier={1.4}>
        {APP_NAME}
      </Heading>
      <SettingsButton open={() => openPage('settings')} />
    </View>
  )
}

export const SettingsButton = ({ open }: { open: () => void }) => (
  <Button isSmall onPress={open}>
    Settings
  </Button>
)

/** Above the other pages, with the way back. */
export function PageTitle({ title }: { title: string }) {
  const { page, openPage } = useAppStore()
  const above = pageAbove(page)
  return (
    <View style={LINE}>
      <Heading style={{ flex: 1, fontSize: 26, lineHeight: 32 }}>{title}</Heading>
      <Button isSmall onPress={() => openPage(above)}>
        {above === 'home' ? 'Done' : 'Back'}
      </Button>
    </View>
  )
}

/** Follows a download from the pages that do not show it themselves. */
export function RunningNow() {
  const colours = useColours()
  const running = useRunningNow()
  const openPage = useAppStore((state) => state.openPage)
  if (!running) return null
  const { title, progress } = running
  const text = shortProgressText(progress)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Now downloading: ${title}, ${text}`}
      onPress={() => openPage('home')}
      style={{
        minHeight: 48,
        justifyContent: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
        gap: 6,
        borderTopWidth: 1,
        borderTopColor: colours.border,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Text size="small" isBold numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Text>
        <Text size="small" tone="muted">
          {text}
        </Text>
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: colours.muted }}>
        <View
          style={{
            width: `${percentOf(progress) ?? 0}%`,
            height: 4,
            borderRadius: 2,
            backgroundColor: colours.primary,
          }}
        />
      </View>
    </Pressable>
  )
}
