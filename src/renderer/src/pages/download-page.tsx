import { PageLayout } from '@/components/page-layout'
import { useAppStore } from '@/store/app-store'

export function DownloadPage() {
  const saveFolder = useAppStore((state) => state.settings?.saveFolder)
  return (
    <PageLayout
      title="Download"
      footer={
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted-foreground">Save to</p>
          <p className="truncate" title={saveFolder}>
            {saveFolder}
          </p>
        </div>
      }
    >
      <div className="max-w-[56ch] space-y-3 pt-6 md:pt-14">
        <h2 className="font-display text-[26px] leading-tight font-semibold text-balance">
          Save a YouTube video or Short to this PC
        </h2>
        <p className="text-muted-foreground">
          Download only videos you own or have permission to save.
        </p>
      </div>
    </PageLayout>
  )
}
