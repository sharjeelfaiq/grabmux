import { useEffect, useState, type ReactNode } from 'react'
import type { Hint } from '@shared/facts/guide/hints'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { offerText, useOfferStore } from '@shared/ui/engines/renewal-offer'
import { hintLine, hintNow, isOfferNow, useNews } from '@shared/ui/hint'
import { Button } from '@/ui/button'
import { NOTICE } from '@/ui/notice'

/** What came with a new version, one question or one hint. They stand quietly above the saved videos. */
export function GuideLine() {
  const news = useNews()
  const [isOffer, setIsOffer] = useState(isOfferNow)
  const [hint, setHint] = useState(isOffer ? null : hintNow)
  const look = useOfferStore((state) => state.look)
  useEffect(() => void look(), [look])
  if (news) return <NewsLine {...news} />
  if (isOffer) return <OfferLine leave={() => setIsOffer(false)} />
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
  <Frame label={label} text={text}>
    <Button onClick={use}>{button}</Button>
    <Button variant="plain" onClick={close}>
      Close
    </Button>
  </Frame>
)

function OfferLine({ leave }: { leave: () => void }) {
  const { isBusy, problem, shown, update, always } = useOfferStore()
  useEffect(shown, [shown])
  return (
    <Frame label="Download engine" text={offerText(isBusy, problem)}>
      {!problem && (
        <>
          <Button
            disabled={isBusy}
            onClick={() => void update().then((isThere) => isThere && leave())}
          >
            Update
          </Button>
          <Button disabled={isBusy} onClick={() => void always().then(leave)}>
            Always do this
          </Button>
        </>
      )}
      <Button variant="plain" onClick={leave}>
        Close
      </Button>
    </Frame>
  )
}

interface FrameProps {
  label: string
  text: string
  /** The buttons. */
  children: ReactNode
}

const Frame = ({ label, text, children }: FrameProps) => (
  <section aria-label={label} className={NOTICE}>
    <p role="status" className="min-w-0 flex-1 basis-60 wrap-anywhere">
      {text}
    </p>
    <div className="flex flex-wrap gap-2">{children}</div>
  </section>
)
