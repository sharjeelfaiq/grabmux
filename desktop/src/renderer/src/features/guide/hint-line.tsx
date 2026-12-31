import { useEffect, useState, type ReactNode } from 'react'
import type { Hint } from '@shared/facts/guide/hints'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { againLine, useAgainStore } from '@shared/ui/engines/failed-again'
import { offerText, useOfferStore } from '@shared/ui/engines/renewal-offer'
import { againNow, hintLine, hintNow, isOfferNow, useNews } from '@shared/ui/hint'
import { Button } from '@/ui/button'
import { Notice } from '@/ui/notice'

/** What came with a new version, one question or one hint. They stand quietly above the saved videos. */
export function GuideLine() {
  const news = useNews()
  const [isOffer, setIsOffer] = useState(isOfferNow)
  const [again, setAgain] = useState(isOffer ? 0 : againNow)
  const [hint, setHint] = useState(isOffer || again > 0 ? null : hintNow)
  const look = useOfferStore((state) => state.look)
  const lookAgain = useAgainStore((state) => state.look)
  useEffect(() => void look(), [look])
  useEffect(() => void lookAgain(), [lookAgain])
  if (news) return <NewsLine {...news} />
  if (isOffer) return <OfferLine leave={() => setIsOffer(false)} />
  if (again > 0) return <AgainLine count={again} leave={() => setAgain(0)} />
  return hint && <HintLine hint={hint} leave={() => setHint(null)} />
}

function NewsLine(news: LineProps) {
  const newsShown = useGuideStore((state) => state.newsShown)
  useEffect(newsShown, [newsShown])
  return <Line {...news} label="New in this version" />
}

function AgainLine({ count, leave }: { count: number; leave: () => void }) {
  const answer = useAgainStore((state) => state.answer)
  const say = (isWanted: boolean) => () => {
    leave()
    answer(isWanted)
  }
  return <Line label="Failed videos" {...againLine(count)} close={say(false)} use={say(true)} />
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
    <Frame label="Download engine" text={offerText(isBusy, problem)} isProblem={problem !== null}>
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
  isProblem?: boolean
  /** The buttons. */
  children: ReactNode
}

const Frame = ({ label, text, isProblem, children }: FrameProps) => (
  <Notice label={label} isProblem={isProblem} buttons={children}>
    <p role="status" className="wrap-anywhere">
      {text}
    </p>
  </Notice>
)
