import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** The small picture that Grabmux keeps on this PC for a video in one of its lists. */
export function SavedPicture({ videoId, className }: { videoId: string; className?: string }) {
  const [address, setAddress] = useState<string | null>(null)
  useEffect(() => {
    let isShown = true
    void window.grabmux
      .getPicture({ videoId })
      .catch(() => null)
      .then((address) => isShown && setAddress(address))
    return () => void (isShown = false)
  }, [videoId])
  return (
    <div
      className={cn(
        'grid aspect-video w-22 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted text-[13px] text-muted-foreground md:w-28',
        className,
      )}
    >
      {address ? <img src={address} alt="" className="size-full object-cover" /> : 'No picture'}
    </div>
  )
}
