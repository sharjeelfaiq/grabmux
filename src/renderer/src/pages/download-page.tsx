import type { ReactNode } from 'react'
import { LinkField } from '@/components/link-field'
import { PageLayout } from '@/components/page-layout'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { VideoSummary } from '@/components/video-summary'
import { useAppStore } from '@/store/app-store'
import { useVideoStore } from '@/store/video-store'

export function DownloadPage() {
  return (
    <PageLayout title="Download" footer={<SaveFolder />}>
      <LinkField />
      <div className="mt-4 md:mt-6">
        <VideoArea />
      </div>
    </PageLayout>
  )
}

function VideoArea() {
  const { state, readAgain } = useVideoStore()
  switch (state.status) {
    case 'empty':
      return (
        <Intro title="Save a YouTube video or Short to this PC">
          <p>
            Paste the link of one public video above. Grabmux shows what it found before it
            downloads anything.
          </p>
          <p className="text-muted-foreground">
            Download only videos you own or have permission to save.
          </p>
        </Intro>
      )
    case 'rejected':
      return null
    case 'loading':
      return (
        <div role="status">
          <Intro title="Reading the video's details">
            <p className="text-muted-foreground">This can take a few seconds.</p>
          </Intro>
        </div>
      )
    case 'ready':
      return <VideoSummary video={state.video} />
    case 'failed':
      return (
        <Problem title={state.title} message={state.message}>
          {state.canRetry && (
            <Button variant="default" onClick={readAgain}>
              Try again
            </Button>
          )}
        </Problem>
      )
  }
}

function Intro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-[56ch] space-y-3 md:pt-8">
      <h2 className="font-display text-[26px] leading-tight font-semibold text-balance">{title}</h2>
      {children}
    </div>
  )
}

function SaveFolder() {
  const saveFolder = useAppStore((state) => state.settings?.saveFolder)
  return (
    <div className="min-w-0 flex-1">
      <p className="text-[13px] text-muted-foreground">Save to</p>
      <p className="truncate" title={saveFolder}>
        {saveFolder}
      </p>
    </div>
  )
}
