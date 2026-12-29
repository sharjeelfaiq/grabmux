import type { Video } from '@shared/api'
import { failureMessage } from '@shared/facts/problems/failures'
import { usualName } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { reportParts } from '@shared/ui/problems/failure-step'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useSavedBefore } from '@shared/ui/saved/saved-before'
import { STORY_NOTICE } from '@shared/ui/sites/story-notice'
import { canSaveAtOnce, UNTESTED_NOTICE } from '@shared/ui/sites/untested'
import { videoOptions, type OptionStep } from '@shared/ui/video/video-options'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useState, type ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { askForNotifications } from '../../features/app/notification-permission'
import { PermissionNotice } from '../../features/app/permission-notice'
import { Notice } from '../../features/video/notice'
import { OptionsPage, OptionStepPage } from '../../features/video/option-steps'
import { TopPicture } from '../../ui/above/pull-line'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { SheetRoom } from '../../ui/above/sheet-room'
import { Button } from '../../ui/button'
import { Alert, Status, Text } from '../../ui/text'
import { DownloadButtons, DownloadRefusal } from '../download-buttons'
import { QualityLine } from './quality-line'
import { qualitySteps } from './quality-steps'
import { OpenGrabmux, Saving } from './saving'
import { SharePicture } from './share-picture'
import { useShareStore } from './share-store'
import { useClosesItself } from './closes-itself'

type Step = OptionStep | 'options'

/** A link from the Share menu, above the app that it comes from. */
export function SharePanel({ onClose }: { onClose: () => void }) {
  const { state } = useVideoStore()
  return (
    <SheetRoom>
      {state.status === 'ready' && !state.video.isLive && !isSeveral(state) ? (
        <ReadyVideo key={state.video.id} video={state.video} onClose={onClose} />
      ) : (
        <Other onClose={onClose} />
      )}
    </SheetRoom>
  )
}

const isSeveral = ({ post }: { post?: { videos: unknown[] } }) => (post?.videos.length ?? 0) > 1

function Other({ onClose }: { onClose: () => void }) {
  const { link, state, readAgain, openStory, tryUntested } = useVideoStore()
  const plain = (title: string, children: ReactNode, footer?: ReactNode) => (
    <Sheet label={title} onClose={onClose} footer={footer}>
      <SheetTitle title={title} onClose={onClose} />
      {children}
    </Sheet>
  )
  const more = (title: string, text: string) =>
    plain(title, <Text tone="muted">{text}</Text>, <OpenGrabmux />)
  switch (state.status) {
    case 'loading':
      return <Reading key="main" link={link} onClose={onClose} />
    case 'empty':
      return <AfterPress key="main" onClose={onClose} />
    case 'rejected':
      return plain('No video in this link', <Text>{state.message}</Text>)
    case 'before-story':
      return plain(
        STORY_NOTICE.title,
        <Notice {...STORY_NOTICE} onAgree={() => void openStory()} />,
      )
    case 'untested':
      return plain(
        UNTESTED_NOTICE.title(state.site),
        <Notice {...UNTESTED_NOTICE} onAgree={tryUntested} />,
      )
    case 'ready':
      return isSeveral(state)
        ? more('Several videos', 'Grabmux opens, and you choose which of them to save.')
        : more('Live now', 'Grabmux opens, and you choose what to record of this stream.')
    case 'list':
      return more('A list of videos', 'Grabmux opens, and you choose which of them to save.')
    case 'several':
      return more('Several links', 'Grabmux opens, and you choose which of them to save.')
    // Words are looked for only where somebody types them.
    case 'search':
      return null
    case 'failed': {
      const [message] = failureMessage(state.failure).split('\n')
      return plain(
        reportParts(state.failure).title,
        <>
          <Text>{message}</Text>
          <Text tone="muted">Grabmux shows what else you can do.</Text>
        </>,
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <OpenGrabmux />
          <Button isLarge onPress={readAgain}>
            Try again
          </Button>
        </View>,
      )
    }
  }
}

interface FrameProps {
  video: Video | null
  children?: ReactNode
  footer: ReactNode
  onClose: () => void
}

/** The picture above the rest, or beside it on a phone on its side. */
function Panel({ video, children, footer, onClose }: FrameProps) {
  const { width, height, fontScale } = useWindowDimensions()
  // The title stands on the picture and grows with the letters of the phone.
  const grown = Math.min(Math.max(fontScale, 1), 1.6)
  const videoId = useShareStore((state) => state.videoId)
  const isLow = height < 500 && width > 560
  const about = { video, videoId, onClose }
  if (isLow) {
    return (
      <Sheet label="Save a video" onClose={onClose}>
        <View style={{ flexDirection: 'row', gap: 20 }}>
          <SharePicture {...about} style={{ width: '44%', minHeight: 180 * grown }} />
          <View style={{ flex: 1, gap: 8 }}>
            {children}
            {footer}
          </View>
        </View>
      </Sheet>
    )
  }
  const high = Math.min(Math.max(height * 0.25, 150), 260) * grown
  return (
    <Sheet label="Save a video" hasTopPicture {...{ footer, onClose }}>
      <TopPicture>
        <SharePicture {...about} style={{ height: high, borderRadius: 0 }} />
      </TopPicture>
      {children}
    </Sheet>
  )
}

/** The usual quality is known before the video is. */
function Reading({ link, onClose }: { link: string; onClose: () => void }) {
  const settings = useAppStore((state) => state.settings)
  const { saveLink, problem } = useQueueStore()
  return (
    <Panel
      video={null}
      onClose={onClose}
      footer={
        <Footer problem={problem}>
          <Button
            variant="default"
            isLarge
            disabled={!canSaveAtOnce(link)}
            onPress={() => void askForNotifications().then(() => saveLink(link))}
          >
            Download
          </Button>
        </Footer>
      }
    >
      {settings && <Result name={usualName(settings)} facts="" size="" />}
    </Panel>
  )
}

interface FooterProps {
  problem: string | null
  children: ReactNode
}

/** What has to be known before the first download stands in the place of its button. */
function Footer({ problem, children }: FooterProps) {
  const isKnown = useAppStore(({ settings }) => settings?.noticeRead !== false)
  if (!isKnown) return <PermissionNotice />
  return (
    <>
      {problem && <Alert>{problem}</Alert>}
      <DownloadRefusal />
      {children}
    </>
  )
}

function ReadyVideo({ video, onClose }: { video: Video; onClose: () => void }) {
  const choices = useVideoStore()
  const { text: savedBefore, inQueue } = useSavedBefore()
  const problem = useQueueStore((state) => state.problem)
  const [step, setStep] = useState<{ step: Step; from: 'options' | null } | null>(null)
  const open = (step: Step) => setStep({ step, from: null })
  if (step?.step === 'options') {
    const { rows } = videoOptions(video, choices, { hasSubtitles: true, hasSeveralParts: true })
    const openStep = (step: Step) => setStep({ step, from: 'options' })
    return (
      <OptionsPage
        key="options"
        open={openStep}
        onBack={() => setStep(null)}
        {...{ rows, onClose }}
      />
    )
  }
  if (step) {
    const back = () => (step.from ? open(step.from) : setStep(null))
    const about = { video, choices, onClose, step: step.step as OptionStep }
    return <OptionStepPage key={step.step} hasSeveralParts onBack={back} {...about} />
  }
  const known = inQueue ?? savedBefore
  return (
    <Panel
      key="main"
      {...{ video, onClose }}
      footer={
        <Footer problem={problem}>
          <DownloadButtons />
        </Footer>
      }
    >
      {known && <Status size="small">{known}</Status>}
      {!video.isPhoto && <Choices video={video} open={open} />}
    </Panel>
  )
}

/** What it becomes, its size and the line to change it. */
function Choices({ video, open }: { video: Video; open: (step: Step) => void }) {
  const { quality, chooseQuality, languages, pieces } = useVideoStore()
  const settings = useAppStore((state) => state.settings)
  const steps = qualitySteps(video, quality, settings)
  const now = steps.find(({ isChosen }) => isChosen) ?? steps[0]
  if (!now) return null
  return (
    <>
      <View>
        <Result name={now.name} facts={now.facts} size={now.size} />
        {steps.length > 1 && (
          <QualityLine steps={steps} onChoose={({ choice }) => chooseQuality(choice)} />
        )}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {video.subtitles.length > 0 && (
          <Word isOn={languages.length > 0} onPress={() => open('subtitles')}>
            Subtitles
          </Word>
        )}
        <Word isOn={pieces.length > 0} onPress={() => open('part')}>
          Only a part
        </Word>
        <Word onPress={() => open('options')}>More</Word>
      </View>
    </>
  )
}

const Result = ({ name, facts, size }: { name: string; facts: string; size: string }) => (
  // With large letters the facts go below the name.
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}>
    <Text isBold size="page">
      {name}
    </Text>
    <Text tone="muted" style={{ flexGrow: 1 }}>
      {facts}
    </Text>
    <Text isBold style={{ fontVariant: ['tabular-nums'] }}>
      {size}
    </Text>
  </View>
)

interface WordProps {
  isOn?: boolean
  onPress: () => void
  children: string
}
const Word = ({ isOn, onPress, children }: WordProps) => (
  <Button isSmall isOn={isOn} onPress={onPress} style={{ flexGrow: 1 }}>
    {children}
  </Button>
)

/** The link was handed over. The panel says how far it is, and leaves by itself if nobody touches it. */
function AfterPress({ onClose }: { onClose: () => void }) {
  const { video, videoId } = useShareStore()
  const { status } = useDownloadStore((state) => state.download)
  const touched = useClosesItself(status !== 'failed', onClose)
  return (
    <Panel
      video={video}
      onClose={onClose}
      footer={
        <View onTouchStart={touched} style={{ gap: 8 }}>
          <Saving videoId={video?.id ?? videoId} onClose={onClose} />
        </View>
      }
    />
  )
}
