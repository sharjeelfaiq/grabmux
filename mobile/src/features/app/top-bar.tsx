import { useAppStore } from '@shared/ui/app/app-store'
import { percentOf, shortProgressText } from '@shared/ui/downloads/progress-text'
import { useRunningNow } from '@shared/ui/downloads/running-now'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { leavePage, openSearch, showPart } from './place-store'
import { RowButton } from '../../ui/rows/group'
import { IconButton } from '../../ui/icon'
import { ProgressBar } from '../../ui/progress/line'
import { Heading, Text } from '../../ui/text'

const LINE = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 4,
  paddingLeft: 4,
  paddingRight: 16,
  paddingVertical: 6,
} as const

/** The name of a part of Home, with what is there on each of them. In large letters it has a line of its own. */
export function PartTitle({ title }: { title: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap-reverse',
        alignItems: 'center',
        alignContent: 'center',
        minHeight: 64,
        paddingLeft: 20,
        paddingRight: 8,
      }}
    >
      <Heading size="start" beside={40} style={{ flexGrow: 1 }}>
        {title}
      </Heading>
      <View style={{ flexDirection: 'row', marginLeft: 'auto' }}>
        <PartButtons />
      </View>
    </View>
  )
}

export function PartButtons() {
  const openPage = useAppStore((state) => state.openPage)
  return (
    <>
      <IconButton name="search" label="Search" onPress={openSearch} />
      <IconButton name="settings" label="Settings" onPress={() => openPage('settings')} />
    </>
  )
}

/** Above the other pages, with the way back. */
export const PageTitle = ({ title }: { title: string }) => (
  <TitleLine title={title} onBack={leavePage} />
)

interface TitleLineProps {
  title: string
  onBack: () => void
  /** At the right. */
  children?: ReactNode
}
export const TitleLine = ({ title, onBack, children }: TitleLineProps) => (
  <View style={LINE}>
    <IconButton name="back" label="Back" onPress={onBack} />
    <Heading size="page" style={{ flex: 1 }}>
      {title}
    </Heading>
    {children}
  </View>
)

/** Follows a download from the pages that do not show it themselves. */
export function RunningNow() {
  const running = useRunningNow()
  if (!running) return null
  const { title, progress } = running
  const text = shortProgressText(progress)
  return (
    <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
      <RowButton
        accessibilityRole="button"
        accessibilityLabel={`Now downloading: ${title}, ${text}`}
        onPress={() => showPart('downloading')}
      >
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
            <Text size="small" isBold numberOfLines={1} style={{ flex: 1, minWidth: 120 }}>
              {title}
            </Text>
            <Text size="small" tone="muted">
              {text}
            </Text>
          </View>
          <ProgressBar percent={percentOf(progress) ?? 0} />
        </View>
      </RowButton>
    </View>
  )
}
