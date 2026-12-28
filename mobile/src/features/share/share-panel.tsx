import type { Video } from '@shared/api'
import { usualName } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { percentOf } from '@shared/ui/downloads/progress-text'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useSavedBefore } from '@shared/ui/saved/saved-before'
import { videoOptions, type OptionStep } from '@shared/ui/video/video-options'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useState, type ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { WaitingLine } from '../../ui/progress'
import { Sheet, SHEET_PADDING, SheetRoom } from '../../ui/sheet'
import { Status, Text } from '../../ui/text'
import { askForNotifications } from '../app/notification-permission'
import { share } from '../saved/share'
import { DownloadButtons } from '../video/download-buttons'
import { OptionsPage, OptionStepPage } from '../video/option-steps'
import { FillingButton } from './filling-button'
import { QualityLine } from './quality-line'
import { qualitySteps } from './quality-steps'
import { SharePicture } from './share-picture'

type Step = OptionStep | 'options'

/** A link from the Share menu, above the app that it comes from. Everything happens in this one panel. */
export function SharePanel({ onClose }: { onClose: () => void }) {
  const choices = useVideoStore()
  const { state } = choices
  const [step, setStep] = useState<{ step: Step; from: 'options' | null } | null>(null)
  const video = state.status === 'ready' ? state.video : null
  const open = (step: Step) => setStep({ step, from: null })
  const about = { hasSubtitles: true, hasSeveralParts: true }
  return (
    <SheetRoom>
      {!step || !video ? (
        <Main key="main" video={video} open={open} onClose={onClose} />
      ) : step.step === 'options' ? (
        <OptionsPage
          key="options"
          rows={videoOptions(video, choices, about).rows}
          open={(step) => setStep({ step, from: 'options' })}
          onBack={() => setStep(null)}
          onClose={onClose}
        />
      ) : (
        <OptionStepPage
          key={step.step}
          step={step.step}
          hasSeveralParts
          onBack={() => (step.from ? open(step.from) : setStep(null))}
          {...{ video, choices, onClose }}
        />
      )}
    </SheetRoom>
  )
}

interface MainProps {
  video: Video | null
  open: (step: Step) => void
  onClose: () => void
}

function Main({ video, open, onClose }: MainProps) {
  const { width, height } = useWindowDimensions()
  const download = useDownloadStore((state) => state.download)
  const { text: savedBefore } = useSavedBefore()
  // A phone on its side has the picture beside the choices.
  const isLow = height < 500 && width > 560
  const isBusy = download.status === 'running' || download.status === 'finished'
  const shown = isBusy ? download.video : video
  const picture = (
    <SharePicture
      video={shown}
      onClose={onClose}
      style={isLow ? { width: '44%' } : { height: Math.min(Math.max(height * 0.25, 150), 260) }}
    />
  )
  const rest = isBusy ? (
    <Busy onClose={onClose} />
  ) : video ? (
    <>
      {savedBefore && <Status size="small">{savedBefore}</Status>}
      {!video.isPhoto && <Choices video={video} open={open} />}
      <DownloadButtons />
    </>
  ) : (
    <Reading />
  )
  return (
    <Sheet label="Save a video" onClose={onClose}>
      <View
        style={{
          marginHorizontal: -SHEET_PADDING,
          marginTop: -12,
          ...(isLow && { flexDirection: 'row', marginBottom: -20 }),
        }}
      >
        {picture}
        <View
          style={{
            flex: isLow ? 1 : undefined,
            gap: 14,
            padding: 20,
            paddingBottom: isLow ? 20 : 0,
          }}
        >
          {rest}
        </View>
      </View>
    </Sheet>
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
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {video.subtitles.length > 0 && (
          <Word isOn={languages.length > 0} onPress={() => open('subtitles')}>
            Subtitles
          </Word>
        )}
        {!video.isLive && (
          <Word isOn={pieces.length > 0} onPress={() => open('part')}>
            Only a part
          </Word>
        )}
        <Word onPress={() => open('options')}>More</Word>
      </View>
    </>
  )
}

const Result = ({ name, facts, size }: { name: string; facts: string; size: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
    <Text isBold maxFontSizeMultiplier={1.3} style={{ fontSize: 24, lineHeight: 30 }}>
      {name}
    </Text>
    <Text tone="muted" numberOfLines={1} style={{ flex: 1 }}>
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

/** The usual quality is known before the video is. */
function Reading() {
  const link = useVideoStore((state) => state.link)
  const settings = useAppStore((state) => state.settings)
  const saveLink = useQueueStore((state) => state.saveLink)
  return (
    <>
      <View style={{ gap: 12 }}>
        <Result name={settings ? usualName(settings) : ''} facts="" size="" />
        <WaitingLine />
      </View>
      <Button
        variant="default"
        isLarge
        onPress={() => void askForNotifications().then(() => saveLink(link))}
      >
        Download
      </Button>
    </>
  )
}

/** The same place after the press. The choices have gone, and the button fills up. */
function Busy({ onClose }: { onClose: () => void }) {
  const { download, cancel } = useDownloadStore()
  const [problem, setProblem] = useState<string | null>(null)
  if (download.status === 'finished') {
    const { jobId, file } = download
    return (
      <Row note={problem ?? 'Saved and checked.'}>
        <Button
          variant="default"
          isLarge
          style={{ flex: 1 }}
          onPress={() =>
            void grabmux.openDownload({ jobId, action: 'open' }).then((problem) => {
              setProblem(problem)
              if (!problem) onClose()
            })
          }
        >
          Watch
        </Button>
        <Button isLarge onPress={() => void share(file).then(setProblem)}>
          Share
        </Button>
      </Row>
    )
  }
  if (download.status !== 'running') return null
  return (
    <Row note="You can go back to your app. Grabmux tells you when it is saved.">
      <FillingButton percent={percentOf(download.progress)} />
      <Button variant="plain" disabled={download.isStopping} onPress={() => void cancel(false)}>
        Undo
      </Button>
    </Row>
  )
}

const Row = ({ note, children }: { note: string; children: ReactNode }) => (
  <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{children}</View>
    <Status size="small">{note}</Status>
  </>
)
