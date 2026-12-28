import type { Video } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { usualName } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { videoFacts } from '@shared/ui/video/video-facts'
import { useVideoStore } from '@shared/ui/video/video-store'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { IconButton } from '../../ui/icon'
import { LineButton } from '../../ui/line-button'
import { Frame, LargeImage, Tag, useLargePicture } from '../../ui/picture'
import { WaitingLine } from '../../ui/progress'
import { Sheet } from '../../ui/sheet'
import { Text } from '../../ui/text'
import { askForNotifications } from '../app/notification-permission'
import { DownloadButtons } from '../video/download-buttons'

interface SharePanelProps {
  onClose: () => void
  /** The whole app, for everything that needs more room. */
  onOpenApp: () => void
}

/** A link from the Share menu, above the app that it comes from. */
export function SharePanel({ onClose, onOpenApp }: SharePanelProps) {
  const { link, state } = useVideoStore()
  const settings = useAppStore((state) => state.settings)
  const saveLink = useQueueStore((state) => state.saveLink)
  const isReady = state.status === 'ready'
  return (
    <Sheet
      label="Save a video"
      onClose={onClose}
      footer={
        isReady ? (
          <DownloadButtons />
        ) : (
          <Button
            variant="default"
            isLarge
            onPress={() => void askForNotifications().then(() => saveLink(link))}
          >
            Download
          </Button>
        )
      }
    >
      {isReady ? <About video={state.video} onClose={onClose} /> : <Reading onClose={onClose} />}
      <View>
        <LineButton
          name="Options"
          value={settings ? usualName(settings) : ''}
          label="Options, opens Grabmux"
          onPress={onOpenApp}
        />
        <Text size="small" tone="muted">
          Options opens Grabmux.
        </Text>
      </View>
    </Sheet>
  )
}

function About({ video, onClose }: { video: Video; onClose: () => void }) {
  const { id, title, thumbnailUrl, durationSeconds } = video
  const picture = useLargePicture(id, thumbnailUrl)
  return (
    <Head
      onClose={onClose}
      picture={
        <Frame hasPicture={picture.url !== null} style={{ width: 128 }}>
          <LargeImage picture={picture} />
          {durationSeconds !== null && (
            <Tag style={{ right: 6, bottom: 6 }}>{formatDuration(durationSeconds)}</Tag>
          )}
        </Frame>
      }
    >
      <Text isBold numberOfLines={2} style={TITLE}>
        {title}
      </Text>
      <Text size="small" tone="muted">
        {videoFacts(video)}
      </Text>
    </Head>
  )
}

const Reading = ({ onClose }: { onClose: () => void }) => (
  <Head
    onClose={onClose}
    picture={
      <Frame hasPicture isSmall style={{ width: 128 }}>
        {null}
      </Frame>
    }
  >
    <Text isBold style={TITLE}>
      Reading the video
    </Text>
    <WaitingLine />
    <Text size="small" tone="muted">
      You can download it already.
    </Text>
  </Head>
)

const TITLE = { fontSize: 18, lineHeight: 24 } as const

interface HeadProps {
  picture: ReactNode
  onClose: () => void
  children: ReactNode
}

const Head = ({ picture, onClose, children }: HeadProps) => (
  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 8 }}>
    {picture}
    <View style={{ flex: 1, gap: 4 }}>{children}</View>
    <IconButton
      name="close"
      label="Close"
      onPress={onClose}
      style={{ marginRight: -12, marginTop: -12 }}
    />
  </View>
)
