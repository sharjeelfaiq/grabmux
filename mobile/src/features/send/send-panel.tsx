import type { SendState } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendView, useSendChoice } from '@shared/ui/send/send-view'
import { Button } from '../../ui/button'
import { Choice } from '../../ui/choice'
import { Wrap } from '../../ui/layout'
import { ProgressBar } from '../../ui/progress/line'
import { Waiting } from '../../ui/progress/waiting'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Alert, Status, Text } from '../../ui/text'
import { ROW_PICTURE, SavedPicture } from '../../ui/picture'
import { PictureRow, TICK } from '../../ui/rows/picture-row'
import { Rows } from '../../ui/rows/group'

/** Sends saved videos to a PC in the same home network, and gets some from there. */
export function SendPanel() {
  const { isOpen, state } = useSendStore()
  if (!isOpen) return null
  if (!state) return <Choose />
  return state.step === 'code' ? <Code /> : <Step state={state} />
}

function Choose() {
  const close = useSendStore((store) => store.close)
  const { name, items, chosen, choose, note, size, action, start } = useSendChoice()
  return (
    <Sheet
      label={name}
      onClose={close}
      footer={
        <>
          {size && (
            <Text size="small" tone="muted">
              {size}
            </Text>
          )}
          <Button variant="default" isLarge onPress={start}>
            {action}
          </Button>
        </>
      }
    >
      <SheetTitle title={name} onClose={close} />
      <Text size="small" tone="muted">
        {note}
      </Text>
      <Rows accessibilityLabel="Saved videos">
        {items.map(({ id, videoId, title, bytes }) => (
          <Choice
            key={id}
            isMany
            isChosen={chosen.has(id)}
            label={title}
            onChoose={() => choose(id)}
          >
            <PictureRow
              beside={TICK}
              picture={<SavedPicture videoId={videoId} isSmall style={ROW_PICTURE} />}
            >
              <Text isBold numberOfLines={2} size="tile">
                {title}
              </Text>
              <Text size="small" tone="muted">
                {formatBytes(bytes!)}
              </Text>
            </PictureRow>
          </Choice>
        ))}
      </Rows>
    </Sheet>
  )
}

const CODE_TITLE = 'Read the code on your PC'

/** The camera of the phone reads it, so Grabmux needs no permission for that. */
function Code() {
  const { close, again } = useSendStore()
  return (
    <Sheet label={CODE_TITLE} onBack={again} onClose={close}>
      <SheetTitle title={CODE_TITLE} onBack={again} onClose={close} />
      <Text>1. On the PC, open Saved in Grabmux and choose Send to phone.</Text>
      <Text>2. Point the camera of this phone at the code there and open the link.</Text>
      <Waiting>
        <Text size="small" tone="muted">
          A PC that is paired already is found without the code, as soon as sending is open there.
        </Text>
      </Waiting>
      <Text size="small" tone="muted">
        Both devices have to be in the same home network. Guest networks often keep devices apart.
      </Text>
    </Sheet>
  )
}

/** Everything after the code: the number, the questions, the progress and the end. */
function Step({ state }: { state: SendState }) {
  const { close, again, answer } = useSendStore()
  const view = sendView(state)
  const { title, text, list, room, percent, yes, no } = view
  const hasEnded = state.step === 'done' || state.step === 'failed'
  return (
    <Sheet
      label={title}
      onClose={close}
      depth={2}
      footer={
        <>
          {yes && (
            <Button variant="default" isLarge onPress={() => answer(true)}>
              {yes}
            </Button>
          )}
          {no && <Button onPress={() => answer(false)}>{no}</Button>}
          {hasEnded && (
            <Button variant="default" isLarge onPress={close}>
              Close
            </Button>
          )}
          {hasEnded && <Button onPress={again}>Send more</Button>}
          {!yes && !hasEnded && <Button onPress={close}>Stop</Button>}
        </>
      }
    >
      <SheetTitle title={title} onClose={close} />
      {state.step === 'compare' && (
        <Text isBold size="number" style={{ letterSpacing: 4 }}>
          {state.digits}
        </Text>
      )}
      {percent !== null && <ProgressBar isLarge percent={percent} />}
      {view.isWaiting ? (
        <Waiting>{text && <Status>{text}</Status>}</Waiting>
      ) : (
        text && (view.isProblem ? <Alert>{text}</Alert> : <Status>{text}</Status>)
      )}
      {list.map(({ title, size }, index) => (
        <Wrap key={index}>
          <Text style={{ flex: 1 }}>{title}</Text>
          <Text tone="muted">{size}</Text>
        </Wrap>
      ))}
      {room && (
        <Text size="small" tone="muted">
          {room}
        </Text>
      )}
      {state.step === 'moving' && (
        <Text size="small" tone="muted">
          Keep Grabmux open on both devices.
        </Text>
      )}
    </Sheet>
  )
}
