import { useState } from 'react'
import type { SignInSite } from '@shared/facts/sites/sites'
import { createSignInQuestion, LAST_STEP, LEFT_FILE, signInTexts } from '@shared/ui/sign-in/sign-in'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'

interface SignInDialogProps {
  site: SignInSite
  onClose: () => void
  onAdded: () => void
}

export function SignInDialog({ site, onClose, onAdded }: SignInDialogProps) {
  const texts = signInTexts(site)
  const [useQuestion] = useState(() => createSignInQuestion(site, onAdded))
  const { problem, left, open, choose, remove } = useQuestion()
  if (left) return <LeftFile name={left} problem={problem} remove={remove} onDone={onAdded} />
  return (
    <Dialog
      title={texts.title}
      onClose={onClose}
      buttons={
        <>
          {/* Declining is the safe choice. */}
          <Button variant="default" onClick={onClose}>
            Stay signed out
          </Button>
          <Button onClick={() => void choose()}>Choose the file</Button>
        </>
      }
    >
      <p className="font-semibold">{texts.warning}</p>
      <p>{texts.limits} your browser as a file.</p>
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          Add a cookie export extension to your browser. Grabmux did not make these. The guide of
          yt-dlp, its download engine, names them:
          <div className="flex flex-wrap gap-2 py-2">
            <Button onClick={() => void open('chrome')}>Open page for Chrome or Edge</Button>
            <Button onClick={() => void open('firefox')}>Open page for Firefox</Button>
          </div>
        </li>
        <li>In your browser's extension settings, allow it in private or incognito windows.</li>
        <li>{texts.signIn}</li>
        {texts.plainPage && (
          <li>
            In the same tab, go to <span className="select-text">{texts.plainPage}</span>. This
            plain page helps the sign-in last longer.
          </li>
        )}
        <li>
          Click the extension and export the cookies as a cookies.txt file. Then close the private
          window. Do not sign out.
        </li>
        <li>{LAST_STEP}</li>
      </ol>
      <p className="text-muted-foreground">
        {texts.keeps} PC {texts.sends}
      </p>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </Dialog>
  )
}

interface LeftFileProps {
  name: string
  problem: string | null
  remove: () => Promise<void>
  onDone: () => void
}

/** Nothing is deleted without a press. Closing it keeps the file. */
function LeftFile({ name, problem, remove, onDone }: LeftFileProps) {
  return (
    <Dialog
      title={LEFT_FILE.title}
      onClose={onDone}
      buttons={
        problem ? (
          <Button onClick={onDone}>Close</Button>
        ) : (
          <>
            <Button variant="default" onClick={() => void remove()}>
              {LEFT_FILE.delete}
            </Button>
            <Button onClick={onDone}>{LEFT_FILE.keep}</Button>
          </>
        )
      }
    >
      <p>{LEFT_FILE.text(name, 'PC')}</p>
      {problem && (
        <p role="alert" className="text-destructive select-text">
          {problem}
        </p>
      )}
    </Dialog>
  )
}
