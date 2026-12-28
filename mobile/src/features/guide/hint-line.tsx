import type { Hint } from '@shared/facts/guide/hints'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { hintLine, hintNow, useNews } from '@shared/ui/hint'
import { useEffect, useState } from 'react'
import { Button } from '../../ui/button'
import { Notice } from '../../ui/layout'
import { Status } from '../../ui/text'

/** What came with a new version, or one hint. Both stand quietly above the saved videos. */
export function GuideLine() {
  const news = useNews()
  const [hint, setHint] = useState(hintNow)
  if (news) return <NewsLine {...news} />
  return hint && <HintLine hint={hint} leave={() => setHint(null)} />
}

function NewsLine(news: LineProps) {
  const newsShown = useGuideStore((state) => state.newsShown)
  useEffect(newsShown, [newsShown])
  return <Line {...news} />
}

function HintLine({ hint, leave }: { hint: Hint; leave: () => void }) {
  const shown = useGuideStore((state) => state.shown)
  useEffect(() => shown(hint), [hint, shown])
  const { text, button, close, use } = hintLine(hint, 'phone')
  const after = (run: () => void) => () => {
    leave()
    run()
  }
  return <Line text={text} button={button} close={after(close)} use={after(use)} />
}

interface LineProps {
  text: string
  button: string
  close: () => void
  use: () => void
}

const Line = ({ text, button, close, use }: LineProps) => (
  <Notice
    action={
      <>
        <Button onPress={use}>{button}</Button>
        <Button onPress={close}>Close</Button>
      </>
    }
  >
    <Status>{text}</Status>
  </Notice>
)
