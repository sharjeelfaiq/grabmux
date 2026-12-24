import { useEffect, useRef, useState } from 'react'
import type { ExtensionBrowser } from '@shared/api'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

interface SignInDialogProps {
  onClose: () => void
  onAdded: () => void
}

export function SignInDialog({ onClose, onAdded }: SignInDialogProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const decline = useRef<HTMLButtonElement>(null)
  // Declining is the safe choice. In a small window the warning must stay in view.
  useEffect(() => decline.current?.focus({ preventScroll: true }), [])
  const choose = async () => {
    const reply = await window.grabmux.addSession().catch(() => null)
    if (reply?.isAdded) onAdded()
    else setProblem(reply ? reply.problem : 'The sign-in could not be saved.')
  }
  const open = async (browser: ExtensionBrowser) => {
    const problem = await window.grabmux.openExtension({ browser }).catch(() => null)
    setProblem(problem)
  }
  return (
    <Dialog title="Use a YouTube sign-in?" onClose={onClose}>
      <p className="mt-2 font-semibold">
        YouTube may ban an account that is used this way. Use a spare account, never your main one.
      </p>
      <p className="mt-2">
        Signing in does not always get past this check. Google does not allow signing in inside apps
        like Grabmux, so you bring the sign-in from your browser as a file.
      </p>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li>
          Add a cookie export extension to your browser. Grabmux did not make these. The guide of
          yt-dlp, its download engine, names them:
          <div className="flex flex-wrap gap-2 py-2">
            <Button onClick={() => void open('chrome')}>Open page for Chrome or Edge</Button>
            <Button onClick={() => void open('firefox')}>Open page for Firefox</Button>
          </div>
        </li>
        <li>In your browser's extension settings, allow it in private or incognito windows.</li>
        <li>Open one private window and sign in to youtube.com with the spare account.</li>
        <li>
          In the same tab, go to <span className="select-text">youtube.com/robots.txt</span>. This
          plain page helps the sign-in last longer.
        </li>
        <li>
          Click the extension and export the cookies as a cookies.txt file. Then close the private
          window. Do not sign out.
        </li>
        <li>Choose that file here. Afterwards, delete it from your Downloads folder.</li>
      </ol>
      <p className="mt-2 text-muted-foreground">
        Grabmux uses only the cookies of youtube.com. It keeps an encrypted copy on this PC and
        sends it only to YouTube. You can delete it in Settings.
      </p>
      {problem && (
        <p role="alert" className="mt-3 text-destructive">
          {problem}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button ref={decline} variant="default" onClick={onClose}>
          Stay signed out
        </Button>
        <Button onClick={() => void choose()}>Choose the file</Button>
      </div>
    </Dialog>
  )
}
