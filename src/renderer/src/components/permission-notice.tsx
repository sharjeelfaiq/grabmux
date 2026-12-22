import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store/app-store'

/** Shown until the user has confirmed it once. */
export function PermissionNotice() {
  const { settings, confirmNotice } = useAppStore()
  if (!settings || settings.noticeRead) return null
  return (
    <section
      aria-label="Before you start"
      className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border pb-4 md:mb-6 md:pb-6"
    >
      <p className="min-w-0 flex-1 basis-80">
        <strong className="font-semibold">
          Download only videos you own or have permission to save.
        </strong>{' '}
        Copyright and YouTube's terms still apply to everything you save with Grabmux.
      </p>
      <Button onClick={() => void confirmNotice()}>I understand</Button>
    </section>
  )
}
