import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

interface SignInDialogProps {
  onClose: () => void
  onAdded: () => void
}

export function SignInDialog({ onClose, onAdded }: SignInDialogProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const choose = async () => {
    const reply = await window.grabmux.addSession().catch(() => null)
    if (reply?.isAdded) onAdded()
    else setProblem(reply ? reply.problem : 'The sign-in could not be saved.')
  }
  return (
    <Dialog title="Use a YouTube sign-in?" onClose={onClose}>
      <p className="mt-2 font-semibold">
        YouTube may ban an account that is used this way. Use a spare account, never your main one.
      </p>
      <p className="mt-2">
        Signing in does not always get past this check. Google does not allow signing in inside apps
        like Grabmux, so the sign-in comes from your browser:
      </p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Open a private window and sign in to YouTube with the spare account.</li>
        <li>
          Use a browser extension you trust to export the cookies of youtube.com to a cookies.txt
          file.
        </li>
        <li>Close the private window without signing out.</li>
        <li>Choose the file here, then delete it from its folder.</li>
      </ol>
      <p className="mt-2 text-muted-foreground">
        Grabmux keeps an encrypted copy on this PC and sends it only to YouTube. You can delete it
        in Settings.
      </p>
      {problem && (
        <p role="alert" className="mt-3 text-destructive">
          {problem}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={onClose}>
          Stay signed out
        </Button>
        <Button onClick={() => void choose()}>Choose the file</Button>
      </div>
    </Dialog>
  )
}
