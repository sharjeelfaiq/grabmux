import { usualName } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useSavedBefore } from '@shared/ui/saved/saved-before'
import { canSaveAtOnce } from '@shared/ui/sites/untested'
import { useVideoStore } from '@shared/ui/video/video-store'
import { View } from 'react-native'
import { askForNotifications } from '../features/app/notification-permission'
import { closePanel, Footer } from '../features/video/panel-parts'
import { Sheet } from '../ui/above/sheet'
import { Button } from '../ui/button'
import { useRaised } from '../ui/colours'
import { CONNECTED } from '../ui/connected'
import { QuietWords } from '../ui/quiet'
import { RowBox, Rows } from '../ui/rows/group'
import { Text } from '../ui/text'
import { KnownBefore, useIsLow, WaitingHead } from './video-head'

const READING = {
  title: "Reading the video's details",
  note: 'This can take up to half a minute on a phone.',
}
const UPDATING = {
  title: 'Updating the download engine',
  note: 'Grabmux tests the update, then reads the video again.',
}

/** While a link is read. Everything has the place that it keeps when the answer comes. */
export function ReadingPanel({ isUpdating }: { isUpdating: boolean }) {
  const link = useVideoStore((state) => state.link)
  const words = isUpdating ? UPDATING : READING
  const isLow = useIsLow()
  const { videoId = null } = useSavedBefore()
  return (
    <Sheet
      label={words.title}
      onClose={closePanel}
      hasTopPicture={!isLow}
      isWaiting
      footer={<SaveNow canSave={!isUpdating && canSaveAtOnce(link)} link={link} />}
    >
      <WaitingHead videoId={videoId} {...words} />
      <KnownBefore />
      <QuietChoices />
    </Sheet>
  )
}

/** The user does not have to wait for the details. */
function SaveNow({ canSave, link }: { canSave: boolean; link: string }) {
  const settings = useAppStore((state) => state.settings)
  const saveLink = useQueueStore((state) => state.saveLink)
  if (!canSave) {
    return (
      <Footer>
        <Button variant="default" isLarge disabled>
          Download
        </Button>
      </Footer>
    )
  }
  const usual = settings && (
    <Text size="small" tone="muted">
      Save now takes your usual quality from Settings: {usualName(settings)}.
    </Text>
  )
  return (
    <Footer note={usual}>
      <Button
        variant="default"
        isLarge
        onPress={() => void askForNotifications().then(() => saveLink(link))}
      >
        Save now
      </Button>
    </Footer>
  )
}

/** So wide are the name and the size of the usual qualities. */
const QUALITIES = [
  [150, 54],
  [104, 60],
  [48, 60],
  [190, 60],
] as const

/** Where Video, Audio only, the qualities and Options will be. */
function QuietChoices() {
  const raised = useRaised()
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ gap: 16 }}>
      <View style={{ ...CONNECTED, borderRadius: 20, backgroundColor: raised }} />
      <Rows>
        {QUALITIES.map(([name, size]) => (
          <RowBox key={name}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 24 }}>
              <QuietWords width={name} />
              <QuietWords width={size} />
            </View>
          </RowBox>
        ))}
      </Rows>
      <RowBox>
        <View>
          <QuietWords width={70} />
          <QuietWords width={180} isSmall />
        </View>
      </RowBox>
    </View>
  )
}
