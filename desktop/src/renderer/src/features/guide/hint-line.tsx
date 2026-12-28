import { useEffect, useState } from 'react'
import type { Hint } from '@shared/facts/guide/hints'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { hintLine, hintNow, useNews } from '@shared/ui/hint'
import { Button } from '@/ui/button'
import { NOTICE } from '@/ui/notice'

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
  return <Line {...news} label="New in this version" />
}

function HintLine({ hint, leave }: { hint: Hint; leave: () => void }) {
  const shown = useGuideStore((state) => state.shown)
  useEffect(() => shown(hint), [hint, shown])
  const { text, button, close, use } = hintLine(hint, 'windows')
  const after = (run: () => void) => () => {
    leave()
    run()
  }
  return <Line label="Hint" text={text} button={button} close={after(close)} use={after(use)} />
}

interface LineProps {
  text: string
  button: string
  close: () => void
  use: () => void
}

const Line = ({ label, text, button, close, use }: LineProps & { label: string }) => (
  <section aria-label={label} className={NOTICE}>
    <p role="status" className="min-w-0 flex-1 basis-60 wrap-anywhere">
      {text}
    </p>
    <div className="flex flex-wrap gap-2">
      <Button onClick={use}>{button}</Button>
      <Button variant="plain" onClick={close}>
        Close
      </Button>
    </div>
  </section>
)
