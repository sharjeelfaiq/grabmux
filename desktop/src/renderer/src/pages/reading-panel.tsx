import { usualName } from '@shared/facts/video/preset'
import { closePanel, Footer } from '@/features/video/panel-parts'
import { QuietChoices } from '@/features/video/quiet-choices'
import { Button } from '@/ui/button'
import { Panel } from '@/ui/panel'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useSavedBefore } from '@shared/ui/saved/saved-before'
import { canSaveAtOnce } from '@shared/ui/sites/untested'
import { useVideoStore } from '@shared/ui/video/video-store'
import { KnownBefore, WaitingHead } from './video-head'

const READING = {
  title: "Reading the video's details",
  note: 'This can take up to half a minute.',
}
const UPDATING = {
  title: 'Updating the download engine',
  note: 'Grabmux tests the update, then reads the video again.',
}

/** While a link is read. Everything has the place that it keeps when the answer comes. */
export function ReadingPanel({ isUpdating }: { isUpdating: boolean }) {
  const link = useVideoStore((state) => state.link)
  const words = isUpdating ? UPDATING : READING
  const { videoId = null } = useSavedBefore()
  return (
    <Panel
      title={words.title}
      onClose={closePanel}
      head={<WaitingHead videoId={videoId} {...words} />}
      footer={<SaveNow canSave={!isUpdating && canSaveAtOnce(link)} link={link} />}
    >
      <KnownBefore />
      <QuietChoices />
    </Panel>
  )
}

/** The user does not have to wait for the details. */
function SaveNow({ canSave, link }: { canSave: boolean; link: string }) {
  const settings = useAppStore((state) => state.settings)
  const saveLink = useQueueStore((state) => state.saveLink)
  const usual = canSave && settings && (
    <p className="text-sm text-muted-foreground">
      Save now takes your usual quality from Settings: {usualName(settings)}.
    </p>
  )
  return (
    <Footer note={usual}>
      <Button
        variant="default"
        size="large"
        disabled={!canSave}
        onClick={() => void saveLink(link)}
      >
        {canSave ? 'Save now' : 'Download'}
      </Button>
    </Footer>
  )
}
