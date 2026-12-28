import { Component, useState, type ReactNode } from 'react'
import { FeedbackButton } from '@/components/feedback-button'
import { Button } from '@/components/ui/button'
import { CRASH, noteCrash } from '@shared/ui/problems/crash'

/** Shows a calm page in place of one with an error, which would leave the window empty. */
export class CrashGate extends Component<{ children: ReactNode }, { isBroken: boolean }> {
  override state = { isBroken: false }

  static getDerivedStateFromError() {
    return { isBroken: true }
  }

  override componentDidCatch(error: unknown) {
    noteCrash(error)
  }

  override render() {
    return this.state.isBroken ? <CrashPage /> : this.props.children
  }
}

function CrashPage() {
  const [isCopied, setIsCopied] = useState(false)
  const copy = () => void grabmux.copyCrashes().then(() => setIsCopied(true))
  return (
    <main className="mx-auto flex h-full max-w-xl flex-col justify-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">{CRASH.title}</h1>
      <p>{CRASH.message}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="default" onClick={() => location.reload()}>
          {CRASH.again}
        </Button>
        <Button onClick={copy}>{CRASH.copy}</Button>
        <FeedbackButton variant="plain" />
      </div>
      <p role="status">{isCopied && CRASH.copied}</p>
    </main>
  )
}
