import { APP_NAME } from '@shared/app-info'
import { useMenu, useRunningNow } from '@shared/ui/menu'
import { percentOf, shortProgressText } from '@shared/ui/progress-text'
import { Pressable, View } from 'react-native'
import { useColours } from '../ui/colours'
import { Logo } from '../ui/logo'
import { Heading, Text } from '../ui/text'
import { ProgressLine } from './progress-line'

export function Brand() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
      <Logo size={28} />
      <Heading style={{ fontSize: 20, lineHeight: 24 }}>{APP_NAME}</Heading>
    </View>
  )
}

/** At the bottom of a phone, and at the left side of a wide screen. */
export function PageMenu({ isWide }: { isWide: boolean }) {
  const colours = useColours()
  const menu = useMenu()
  return (
    <View
      accessibilityRole="tablist"
      style={isWide ? { gap: 4, paddingHorizontal: 12 } : { flexDirection: 'row' }}
    >
      {menu.map(({ page, label, isCurrent, count, open }) => {
        const line = isCurrent ? colours.signal : 'transparent'
        return (
          <Pressable
            key={page}
            accessibilityRole="tab"
            accessibilityLabel={count ? `${label} (${count})` : label}
            accessibilityState={{ selected: isCurrent }}
            onPress={open}
            style={[
              { minHeight: 52, justifyContent: 'center', flexDirection: 'row', gap: 6 },
              { alignItems: 'center', backgroundColor: isCurrent ? colours.card : undefined },
              isWide
                ? {
                    justifyContent: 'space-between',
                    paddingHorizontal: 10,
                    borderRadius: 4,
                    borderLeftWidth: 4,
                    borderLeftColor: line,
                  }
                : { flex: 1, borderTopWidth: 3, borderTopColor: line },
            ]}
          >
            <Text
              size={isWide ? 'normal' : 'small'}
              isBold={isCurrent}
              tone={isCurrent ? 'normal' : 'muted'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {label}
              {count && !isWide ? ` ${count}` : ''}
            </Text>
            {count !== null && isWide && <Text>{count}</Text>}
          </Pressable>
        )
      })}
    </View>
  )
}

/** Follows a download from the pages that do not show it themselves. */
export function RunningNow() {
  const running = useRunningNow()
  if (!running) return null
  const { title, progress, open } = running
  const percent = percentOf(progress)
  const text = shortProgressText(progress)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Now downloading: ${title}, ${text}`}
      onPress={open}
      style={{ paddingHorizontal: 16, paddingVertical: 8, gap: 4 }}
    >
      <Text size="small" isBold numberOfLines={1}>
        {title}
      </Text>
      <ProgressLine percent={percent} height={8} />
      <Text size="small" tone="muted">
        {text}
      </Text>
    </Pressable>
  )
}
