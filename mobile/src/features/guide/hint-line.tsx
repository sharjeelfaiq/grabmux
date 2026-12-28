import type { Hint } from '@shared/facts/guide/hints'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { offerText, useOfferStore } from '@shared/ui/engines/renewal-offer'
import { hintLine, hintNow, isOfferNow, useNews } from '@shared/ui/hint'
import { useEffect, useState } from 'react'
import { Button } from '../../ui/button'
import { Notice } from '../../ui/layout'
import { Status } from '../../ui/text'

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

function OfferLine({ leave }: { leave: () => void }) {
  const { isBusy, problem, shown, update, always } = useOfferStore()
  useEffect(shown, [shown])
  return (
    <Notice
      action={
        <>
          {!problem && (
            <>
              <Button
                disabled={isBusy}
                onPress={() => void update().then((isThere) => isThere && leave())}
              >
                Update
              </Button>
              <Button disabled={isBusy} onPress={() => void always().then(leave)}>
                Always do this
              </Button>
            </>
          )}
          <Button onPress={leave}>Close</Button>
        </>
      }
    >
      <Status>{offerText(isBusy, problem)}</Status>
    </Notice>
  )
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
