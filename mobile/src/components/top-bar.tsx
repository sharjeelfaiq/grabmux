import { APP_NAME } from '@shared/app-info'
import { STATUS_NAME } from '@shared/status'
import { pageAbove, useAppStore } from '@shared/ui/app-store'
import { percentOf, shortProgressText } from '@shared/ui/progress-text'
import { useRunningNow } from '@shared/ui/running-now'
import { Pressable, View } from 'react-native'
import { useStatusStore } from '../store/status-store'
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
      <StatusButton />
      <SettingsButton open={() => openPage('settings')} />
    </View>
  )
}

/** Only on a phone with WhatsApp. */
export function StatusButton() {
  const { apps, open } = useStatusStore()
  if (apps.length === 0) return null
  return (
    <Button isSmall accessibilityLabel={STATUS_NAME} onPress={() => void open()}>
      Statuses
    </Button>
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
    <TitleLine
      title={title}
      back={above === 'home' ? 'Done' : 'Back'}
      onBack={() => openPage(above)}
    />
  )
}

interface TitleLineProps {
  title: string
  back: string
  onBack: () => void
}

export const TitleLine = ({ title, back, onBack }: TitleLineProps) => (
  <View style={LINE}>
    <Heading style={{ flex: 1, fontSize: 26, lineHeight: 32 }}>{title}</Heading>
    <Button isSmall onPress={onBack}>
      {back}
    </Button>
  </View>
)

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
