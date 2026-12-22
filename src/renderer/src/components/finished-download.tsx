import { useState } from 'react'
import { formatBytes } from '@shared/format-bytes'
import { Button } from '@/components/ui/button'
import { useDownloadStore, type FinishedDownload as Finished } from '@/store/download-store'
import { useVideoStore } from '@/store/video-store'

export function FinishedDownload({ download }: { download: Finished }) {
  const clear = useDownloadStore((state) => state.clear)
  const changeLink = useVideoStore((state) => state.changeLink)
  const [problem, setProblem] = useState<string | null>(null)

  const { jobId, file, bytes } = download
  const open = async (action: 'open' | 'show') =>
    setProblem(await window.grabmux.openDownload({ jobId, action }))

  return (
    <section role="status" className="border-l-4 border-success pl-5">
      <h2 className="font-display text-[26px] leading-tight font-semibold">Saved and checked</h2>
      <p className="mt-2 max-w-[62ch] wrap-anywhere">{file}</p>
      <p className="mt-2 text-muted-foreground">{formatBytes(bytes)}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={() => void open('open')}>
          Open file
        </Button>
        <Button onClick={() => void open('show')}>Show in folder</Button>
        <Button
          onClick={() => {
            clear()
            changeLink('', true)
          }}
        >
          Save another video
        </Button>
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-destructive">
          {problem}
        </p>
      )}
    </section>
  )
}
