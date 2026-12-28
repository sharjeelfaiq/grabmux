import { useEffect, useRef, useState } from 'react'
import type { ExtensionBrowser } from '@shared/api'
import type { SignInSite } from '@shared/facts/sites/sites'
import {
  addSignIn,
  deleteSignInFile,
  LAST_STEP,
  LEFT_FILE,
  signInTexts,
} from '@shared/ui/sign-in/sign-in'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

interface SignInDialogProps {
  site: SignInSite
  onClose: () => void
  onAdded: () => void
}

export function SignInDialog({ site, onClose, onAdded }: SignInDialogProps) {
  const texts = signInTexts(site)
  const [problem, setProblem] = useState<string | null>(null)
  /** The name of the file, after its sign-in was added. */
  const [left, setLeft] = useState<string | null>(null)
  const decline = useRef<HTMLButtonElement>(null)
  // Declining is the safe choice. In a small window the warning must stay in view.
  useEffect(() => decline.current?.focus({ preventScroll: true }), [])
  const choose = async () => {
    const reply = await addSignIn(site)
    if (reply?.file) setLeft(reply.file)
    else if (reply?.isAdded) onAdded()
    else setProblem(reply ? reply.problem : 'The sign-in could not be saved.')
  }
  const open = async (browser: ExtensionBrowser) => {
    const problem = await grabmux.openExtension({ browser }).catch(() => null)
    setProblem(problem)
  }
  if (left) return <LeftFile name={left} onDone={onAdded} />
  return (
    <Dialog title={texts.title} onClose={onClose}>
      <p className="mt-2 font-semibold">{texts.warning}</p>
      <p className="mt-2">{texts.limits} your browser as a file.</p>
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
      <p className="mt-2 text-muted-foreground">
        {texts.keeps} PC {texts.sends}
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

/** Nothing is deleted without a press. Closing it keeps the file. */
function LeftFile({ name, onDone }: { name: string; onDone: () => void }) {
  const [problem, setProblem] = useState<string | null>(null)
  const remove = async () => {
    const problem = await deleteSignInFile()
    if (problem) setProblem(problem)
    else onDone()
  }
  return (
    <Dialog title={LEFT_FILE.title} onClose={onDone}>
      <p className="mt-2 wrap-anywhere">{LEFT_FILE.text(name, 'PC')}</p>
      {problem && (
        <p role="alert" className="mt-3 wrap-anywhere text-destructive select-text">
          {problem}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {problem ? (
          <Button onClick={onDone}>Close</Button>
        ) : (
          <>
            <Button variant="default" onClick={() => void remove()}>
              {LEFT_FILE.delete}
            </Button>
            <Button onClick={onDone}>{LEFT_FILE.keep}</Button>
          </>
        )}
      </div>
    </Dialog>
  )
}
