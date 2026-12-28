import { useAppStore } from '@shared/ui/app/app-store'
import { percentOf, shortProgressText } from '@shared/ui/downloads/progress-text'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import { Pressable, View } from 'react-native'
import { leavePage, openExtra, showPart } from './place-store'
import { useColours } from '../../ui/colours'
import { IconButton } from '../../ui/icon'
import { ProgressBar } from '../../ui/progress'
import { Heading, Text } from '../../ui/text'

const LINE = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 4,
  paddingLeft: 4,
  paddingRight: 16,
  paddingVertical: 6,
} as const

/** The name of a part of Home, with what is there on each of them. */
export function PartTitle({ title }: { title: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 64,
        paddingLeft: 20,
        paddingRight: 8,
      }}
    >
      <Heading
        style={{ flex: 1, fontSize: 32, lineHeight: 40, letterSpacing: -0.5 }}
        maxFontSizeMultiplier={1.5}
      >
        {title}
      </Heading>
      <PartButtons />
    </View>
  )
}

export function PartButtons() {
  const openPage = useAppStore((state) => state.openPage)
  return (
    <>
      <IconButton name="search" label="Search" onPress={() => openExtra('search')} />
      <IconButton name="settings" label="Settings" onPress={() => openPage('settings')} />
    </>
  )
}

/** Above the other pages, with the way back. */
export const PageTitle = ({ title }: { title: string }) => (
  <TitleLine title={title} onBack={leavePage} />
)

export const TitleLine = ({ title, onBack }: { title: string; onBack: () => void }) => (
  <View style={LINE}>
    <IconButton name="back" label="Back" onPress={onBack} />
    <Heading style={{ flex: 1, fontSize: 24, lineHeight: 32 }}>{title}</Heading>
  </View>
)

/** Follows a download from the pages that do not show it themselves. */
export function RunningNow() {
  const colours = useColours()
  const running = useRunningNow()
  if (!running) return null
  const { title, progress } = running
  const text = shortProgressText(progress)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Now downloading: ${title}, ${text}`}
      onPress={() => showPart('downloading')}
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
      <ProgressBar percent={percentOf(progress) ?? 0} />
    </Pressable>
  )
}
