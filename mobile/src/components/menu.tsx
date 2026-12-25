import type { Progress } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { formatTimeLeft } from '@shared/format-time-left'
import { useAppStore, type Page } from '@shared/ui/app-store'
import { useDownloadStore } from '@shared/ui/download-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { Pressable, View } from 'react-native'
import { useColours } from '../ui/colours'
import { Logo } from '../ui/logo'
import { Heading, Text } from '../ui/text'
import { ProgressLine } from './progress-line'

const PAGES: { page: Page; label: string }[] = [
  { page: 'download', label: 'Download' },
  { page: 'queue', label: 'Queue' },
  { page: 'history', label: 'History' },
  { page: 'settings', label: 'Settings' },
]

const NONE: never[] = []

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
  const { page: open, openPage } = useAppStore()
  // About is a part of Settings.
  const current = open === 'about' ? 'settings' : open
  const items = useQueueStore((state) => state.queue?.items ?? NONE)
  const left = items.filter(({ state }) => state === 'waiting' || state === 'running').length
  return (
    <View
      accessibilityRole="tablist"
      style={isWide ? { gap: 4, paddingHorizontal: 12 } : { flexDirection: 'row' }}
    >
      {PAGES.map(({ page, label }) => {
        const count = page === 'queue' && left > 0 ? left : null
        const isCurrent = page === current
        const line = isCurrent ? colours.signal : 'transparent'
        return (
          <Pressable
            key={page}
            accessibilityRole="tab"
            accessibilityLabel={count ? `${label} (${count})` : label}
            accessibilityState={{ selected: isCurrent }}
            onPress={() => openPage(page)}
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
  const { page, openPage } = useAppStore()
  const { download, showDownload } = useDownloadStore()
  const { queue, progress: latest } = useQueueStore()
  const queued = queue?.items.find(({ state }) => state === 'running')

  if (download.status === 'running') {
    if (page === 'download') return null
    const open = () => {
      showDownload()
      openPage('download')
    }
    return <Running title={download.video.title} progress={download.progress} onOpen={open} />
  }
  if (!queued || page === 'queue') return null
  const progress = latest && latest.jobId === queued.jobId ? latest.report : null
  return <Running title={queued.title} progress={progress} onOpen={() => openPage('queue')} />
}

interface RunningProps {
  title: string
  progress: Progress | null
  onOpen: () => void
}

function Running({ title, progress, onOpen }: RunningProps) {
  const percent = progress ? progress.percent : 0
  const text = [
    percent === null ? 'Size unknown' : `${Math.floor(percent)}%`,
    progress?.secondsLeft != null && formatTimeLeft(progress.secondsLeft),
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Now downloading: ${title}, ${text}`}
      onPress={onOpen}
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
