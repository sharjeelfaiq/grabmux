import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { Text } from '../../ui/text'
import { TickLine } from './backup'
import { useHandOver } from './hand-over-store'
import { offerTexts, questionTexts } from './hand-over-words'

/** What is backed up, and after each group whether the other app has saved it. */
export function BackUpDialog() {
  const { offer, asked } = useHandOver()
  if (asked) return <Question asked={asked} />
  return offer && <Before offer={offer} />
}

const Lines = ({ lines }: { lines: string[] }) =>
  lines.map((line) => <Text key={line}>{line}</Text>)

type State = ReturnType<typeof useHandOver.getState>

function Before({ offer }: { offer: NonNullable<State['offer']> }) {
  const { isBusy, withEarlier, chooseEarlier, start, close } = useHandOver()
  const { lines, earlier, button, canStart } = offerTexts(offer, withEarlier)
  return (
    <Dialog title="Back up your saved files" onClose={close}>
      <Lines lines={lines} />
      {earlier && <TickLine name={earlier} isChosen={withEarlier} onChange={chooseEarlier} />}
      {(canStart || earlier) && (
        <Button variant="default" disabled={isBusy || !canStart} onPress={() => void start()}>
          {button}
        </Button>
      )}
      <Button onPress={close}>{canStart || earlier ? 'Cancel' : 'Close'}</Button>
    </Dialog>
  )
}

function Question({ asked }: { asked: NonNullable<State['asked']> }) {
  const { isBusy, answer, close } = useHandOver()
  const { title, lines } = questionTexts(asked)
  return (
    <Dialog title={title} onClose={close}>
      <Lines lines={lines} />
      <Button variant="default" disabled={isBusy} onPress={() => void answer('yes')}>
        Yes, I pressed Save
      </Button>
      <Button disabled={isBusy} onPress={() => void answer('no')}>
        No, hand them over again
      </Button>
      <Button disabled={isBusy} onPress={() => void answer('stop')}>
        Stop here
      </Button>
    </Dialog>
  )
}
