import { useMemo } from 'react'
import { encode } from 'uqr'
import type { SendState } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName, sendView, useSendChoice } from '@shared/ui/send/send-view'
import { SavedPicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { useGlide, WaitingLine } from '@/components/ui/progress'
import { Tick } from '@/components/ui/tick'

/** Sends saved videos to a phone in the same home network, and gets some from there. */
export function SendPanel() {
  const { isOpen, state } = useSendStore()
  if (!isOpen) return null
  if (!state) return <Choose />
  return state.step === 'code' ? <Code address={state.address ?? ''} /> : <Step state={state} />
}

function Choose() {
  const close = useSendStore((store) => store.close)
  const { items, chosen, choose, note, size, action, start } = useSendChoice()
  return (
    <Panel
      label={sendName()}
      onClose={close}
      footer={
        <div className="flex items-center gap-4">
          {size && <p className="text-sm text-muted-foreground tabular-nums">{size}</p>}
          <Button variant="default" size="large" onClick={start}>
            {action}
          </Button>
        </div>
      }
    >
      <PanelTitle title={sendName()} onClose={close} />
      <p className="text-sm text-muted-foreground">{note}</p>
      <ul aria-label="Saved videos" className="space-y-1">
        {items.map(({ id, videoId, title, bytes }) => (
          <li key={id}>
            <label className="-mx-2 flex items-center gap-3 rounded-md p-2 hover:bg-muted">
              <Tick checked={chosen.has(id)} onChange={() => choose(id)} />
              <span className="w-20 shrink-0">
                <SavedPicture videoId={videoId} />
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="line-clamp-2 font-semibold wrap-anywhere">{title}</span>
                <span className="text-muted-foreground tabular-nums">{formatBytes(bytes!)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

const CODE_TITLE = 'Read this code with your phone'

function Code({ address }: { address: string }) {
  const { close, again } = useSendStore()
  return (
    <Panel label={CODE_TITLE} onBack={again} onClose={close} depth={1}>
      <PanelTitle title={CODE_TITLE} onBack={again} onClose={close} />
      <QrCode text={address} />
      <p>Point the camera of your phone at the code and open the link. Grabmux opens there.</p>
      <p className="text-sm text-muted-foreground">
        A phone that is paired already needs no code. Open Send to PC on it.
      </p>
      <p className="text-sm text-muted-foreground">
        Both devices have to be in the same home network. If Windows asks about its firewall, allow
        Grabmux in private networks. Guest networks often keep devices apart.
      </p>
    </Panel>
  )
}

/** Always dark on white, because many cameras read nothing else. */
function QrCode({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(text, { border: 3, ecc: 'M' })
    const path = data
      .flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : [])))
      .join('')
    return { size, path }
  }, [text])
  return (
    <svg
      role="img"
      data-code={text}
      aria-label="Code for the camera of your phone"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="w-full max-w-80 self-center rounded-lg bg-white"
    >
      <path d={path} fill="#000000" />
    </svg>
  )
}

/** Everything after the code: the number, the questions, the progress and the end. */
function Step({ state }: { state: SendState }) {
  const { close, again, answer } = useSendStore()
  const view = sendView(state)
  const { title, text, list, percent, yes, no } = view
  const hasEnded = state.step === 'done' || state.step === 'failed'
  return (
    <Panel
      label={title}
      onClose={close}
      depth={2}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          {yes && (
            <Button variant="default" size="large" onClick={() => answer(true)}>
              {yes}
            </Button>
          )}
          {no && <Button onClick={() => answer(false)}>{no}</Button>}
          {hasEnded && (
            <Button variant="default" size="large" onClick={close}>
              Close
            </Button>
          )}
          {hasEnded && <Button onClick={again}>Send more</Button>}
          {!yes && !hasEnded && <Button onClick={close}>Stop</Button>}
        </div>
      }
    >
      <PanelTitle title={title} onClose={close} />
      {state.step === 'compare' && (
        <p className="text-5xl font-bold tracking-widest tabular-nums">{state.digits}</p>
      )}
      {percent !== null && <Bar percent={percent} />}
      {view.isWaiting && <WaitingLine />}
      {text &&
        (view.isProblem ? (
          <p role="alert" className="text-destructive">
            {text}
          </p>
        ) : (
          <p role={percent === null ? 'status' : undefined} className="tabular-nums">
            {text}
          </p>
        ))}
      {list.length > 0 && (
        <ul className="space-y-2">
          {list.map(({ title, size }, index) => (
            <li key={index} className="flex gap-4">
              <span className="min-w-0 flex-1 wrap-anywhere">{title}</span>
              <span className="text-muted-foreground tabular-nums">{size}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function Bar({ percent }: { percent: number }) {
  const { cover } = useGlide(percent)
  return (
    <div
      role="progressbar"
      aria-label="Sent so far"
      aria-valuenow={Math.floor(percent)}
      className="h-1 shrink-0 overflow-hidden rounded-sm bg-muted"
    >
      <div className="h-full rounded-sm bg-primary" style={cover} />
    </div>
  )
}
