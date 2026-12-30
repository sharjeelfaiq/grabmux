import { CRASH, noteCrash } from '@shared/ui/problems/crash'
import { Component, useState, type ReactNode } from 'react'
import { Button } from '../../ui/button'
import { AlonePage, Notice, Wrap } from '../../ui/layout'
import { Status, Text } from '../../ui/text'
import { FeedbackButton } from './feedback-button'

/** Shows a calm page in place of one with an error, which would close the whole app. */
export class CrashGate extends Component<{ children: ReactNode }, { isBroken: boolean }> {
  override state = { isBroken: false }
  private stopWatching: (() => void) | undefined

  static getDerivedStateFromError() {
    return { isBroken: true }
  }

  override componentDidMount() {
    this.stopWatching = watchErrors(() => this.setState({ isBroken: true }))
  }

  override componentWillUnmount() {
    this.stopWatching?.()
  }

  override componentDidCatch(error: unknown) {
    noteCrash(error)
  }

  override render() {
    if (!this.state.isBroken) return this.props.children
    return <CrashPage onAgain={() => this.setState({ isBroken: false })} />
  }
}

/** Errors outside the screens. Without this, Android would close the app and end the downloads. */
function watchErrors(onFatal: () => void): () => void {
  const before = ErrorUtils.getGlobalHandler()
  ErrorUtils.setGlobalHandler((error: unknown, isFatal) => {
    noteCrash(error)
    if (__DEV__) before(error, isFatal)
    else if (isFatal) onFatal()
  })
  return () => ErrorUtils.setGlobalHandler(before)
}

function CrashPage({ onAgain }: { onAgain: () => void }) {
  const [isCopied, setIsCopied] = useState(false)
  const copy = () => void grabmux.copyCrashes().then(() => setIsCopied(true))
  return (
    <AlonePage title={CRASH.title}>
      <Notice>
        <Text>{CRASH.message}</Text>
      </Notice>
      <Wrap>
        <Button variant="default" onPress={onAgain}>
          {CRASH.again}
        </Button>
        <Button onPress={copy}>{CRASH.copy}</Button>
        <FeedbackButton variant="plain" />
      </Wrap>
      {isCopied && <Status>{CRASH.copied}</Status>}
    </AlonePage>
  )
}
