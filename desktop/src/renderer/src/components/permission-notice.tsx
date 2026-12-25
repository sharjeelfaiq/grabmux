import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAppStore } from '@shared/ui/app-store'
import { offerCopiedLink } from '@shared/ui/copied-link'

/** Shown until the user has confirmed it once. Small beside the choices for a video. */
export function PermissionNotice({ isSmall }: { isSmall?: boolean }) {
  const { settings, confirmNotice } = useAppStore()
  if (!settings || settings.noticeRead) return null
  return (
    <section
      aria-label="Before you start"
      className={cn(
        'flex flex-wrap items-center gap-x-6 gap-y-3',
        isSmall
          ? 'mb-2.5 border-b border-border pb-2.5 text-[13px]'
          : 'mt-6 rounded-md border border-border bg-muted p-5 md:mt-9',
      )}
    >
      <div className="min-w-0 flex-1 basis-60">
        <p className={cn('font-semibold', !isSmall && 'mb-1 text-[19px] leading-snug')}>
          Download only videos you own or have permission to save.
        </p>
        <p className="text-muted-foreground">
          Copyright and the terms of the site still apply to everything you save with Grabmux.
        </p>
      </div>
      <Button onClick={() => void confirmNotice().then(offerCopiedLink)}>I understand</Button>
    </section>
  )
}
