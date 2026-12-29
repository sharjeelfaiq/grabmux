import { Button } from '@/ui/button'
import { cn } from '@/lib/utils'
import { useAppStore } from '@shared/ui/app/app-store'
import { offerCopiedLink } from '@shared/ui/sites/copied-link'
import { useVideoStore } from '@shared/ui/video/video-store'

/**
 * Shown until the user has confirmed it once. Small beside the choices for a video, and then not on the page below
 * them, where its place stays free.
 */
export function PermissionNotice({ isSmall }: { isSmall?: boolean }) {
  const { settings, confirmNotice } = useAppStore()
  const isInPanel = useVideoStore(
    ({ state: { status } }) => status !== 'empty' && status !== 'rejected',
  )
  if (!settings || settings.noticeRead) return null
  return (
    <section
      aria-label="Before you start"
      className={cn(
        'flex flex-wrap items-center gap-x-6 gap-y-3',
        isSmall ? 'border-b border-border pb-2.5 text-xs' : 'rounded-lg bg-muted px-4 py-3',
        !isSmall && isInPanel && 'invisible',
      )}
    >
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-semibold">Download only videos you own or have permission to save.</p>
        <p className={cn('text-muted-foreground', isSmall && 'short:hidden')}>
          Copyright and the terms of the site still apply to everything you save with Grabmux.
        </p>
      </div>
      <Button
        size="small"
        className={cn(!isSmall && 'bg-background')}
        onClick={() => void confirmNotice().then(offerCopiedLink)}
      >
        I understand
      </Button>
    </section>
  )
}
