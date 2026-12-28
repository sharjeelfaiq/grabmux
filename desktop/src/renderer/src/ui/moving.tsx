import { Component, createRef, type ComponentProps, type RefObject } from 'react'
import { hasMotion, timing } from '@/lib/motion'

interface MovingProps extends Omit<ComponentProps<'ul'>, 'ref'> {
  as: 'main' | 'div' | 'ul' | 'ol'
  /**
   * Changes when something was added, moved or taken away. A list with many rows needs it, because
   * looking for their places takes time. Without it, each update is looked at.
   */
  order?: string
  /** Its parts have no ground while they move, because something lies behind them. */
  isClear?: boolean
}

type Places = Map<Element, { left: number; top: number }>

/** Where the parts are inside their list, also in the middle of a motion. */
function placesOf(list: HTMLElement): Places {
  const own = list.getBoundingClientRect()
  return new Map(
    [...list.children].flatMap((part) => {
      const { left, top, width, height } = part.getBoundingClientRect()
      if (width === 0 && height === 0) return []
      return [[part, { left: left - own.left, top: top - own.top + list.scrollTop }]]
    }),
  )
}

const GLIDES = 'glides'

/** Lets each part glide from where it was to its new place, and what is new appear. */
function glide(list: HTMLElement, before: Places, isClear?: boolean): void {
  for (const part of list.children) {
    for (const one of part.getAnimations()) if (one.id === GLIDES) one.cancel()
  }
  const [moves, appears] = [timing('long', 'moves'), timing('short')]
  const { top: edge } = list.getBoundingClientRect()
  for (const [part, now] of placesOf(list)) {
    const last = before.get(part)
    const isInView = ({ top }: typeof now) => {
      const y = top + edge - list.scrollTop
      return y < innerHeight && y + part.clientHeight > 0
    }
    if (!isInView(now) && !(last && isInView(last))) continue
    if (!last) {
      part.animate([{ opacity: 0 }, {}], appears)
      continue
    }
    const [x, y] = [last.left - now.left, last.top - now.top]
    if (Math.abs(x) < 1 && Math.abs(y) < 1) continue
    // With a ground, so that the words of two rows never mix while one passes the other.
    const ground = isClear ? {} : { backgroundColor: 'var(--color-background)' }
    const from = { translate: `${x}px ${y}px`, ...ground }
    part.animate([from, ground], { ...moves, id: GLIDES })
  }
}

/** A list whose parts are followed by the eye when something is added, moved or taken away. */
export class Moving extends Component<MovingProps> {
  readonly element = createRef<HTMLElement>()

  /** React asks for it just before it changes the page. */
  override getSnapshotBeforeUpdate({ order }: MovingProps): Places | null {
    const isSame = order !== undefined && order === this.props.order
    return isSame || !hasMotion() ? null : placesOf(this.element.current!)
  }

  override componentDidUpdate(_props: unknown, _state: unknown, before: Places | null): void {
    if (before) glide(this.element.current!, before, this.props.isClear)
  }

  override render() {
    const { as, ...props } = this.props
    // Only for this class, and not for the page.
    delete props.order
    delete props.isClear
    // All of them take the same here.
    const List = as as 'ul'
    return <List ref={this.element as RefObject<HTMLUListElement | null>} {...props} />
  }
}
