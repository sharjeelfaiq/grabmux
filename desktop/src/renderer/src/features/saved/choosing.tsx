import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import {
  CHOOSE_ALL,
  useChoice,
  useChoiceStore,
  useIsChoosing,
  useIsChosen,
} from '@shared/ui/saved/choice-store'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { useEffect, type ComponentProps, type MouseEvent, type ReactNode } from 'react'
import { Button } from '@/ui/button'
import { cn } from '@/lib/utils'

type Entries = readonly { key: string }[]

/** With Ctrl, Shift or while others are chosen, a click chooses and does nothing else. */
function pick(event: MouseEvent, id: string, entries: Entries): boolean {
  const { chosen, toggle, reach } = useChoiceStore.getState()
  if (event.shiftKey) {
    reach(
      entries.map(({ key }) => key),
      id,
    )
  } else if (event.ctrlKey || chosen.size > 0) toggle(id)
  else return false
  return true
}

interface ChoosableProps extends Omit<ComponentProps<'button'>, 'onClick' | 'id'> {
  /** Its key in the list. */
  id: string
  title: string
  entries: Entries
  /** What a click does while nobody chooses. Nothing for a video without a file. */
  open: (() => void) | null
  children: ReactNode
}

/** The picture of a saved video. While several are chosen, it is a tick. */
export function Choosable({ id, title, entries, open, children, ...props }: ChoosableProps) {
  const isChoosing = useIsChoosing()
  const isChosen = useIsChosen(id)
  if (!open && !isChoosing) {
    // The way for the keyboard is Select in its menu.
    return (
      <div role="presentation" onClick={(event) => pick(event, id, entries)}>
        {children}
      </div>
    )
  }
  return (
    <button
      type="button"
      {...props}
      data-choice={id}
      {...(isChoosing && {
        role: 'checkbox',
        'aria-checked': isChosen,
        'aria-label': `Choose: ${title}`,
      })}
      onClick={(event) => void (pick(event, id, entries) || open?.())}
      className={cn(
        'relative block w-full rounded-lg hover:outline-2 hover:outline-offset-2 hover:outline-input',
        props.className,
      )}
    >
      {children}
      {isChoosing && (
        <span
          className={cn(
            'absolute inset-0 rounded-[inherit]',
            isChosen && 'border-4 border-primary',
          )}
        >
          <Mark isChosen={isChosen} />
        </span>
      )}
    </button>
  )
}

/** In the corner of the picture, readable on every one. */
const Mark = ({ isChosen }: { isChosen: boolean }) => (
  <span
    className={cn(
      'absolute top-2 left-2 grid size-6.5 place-items-center rounded-full',
      isChosen ? 'bg-primary' : 'border-2 border-tag-foreground bg-tag',
    )}
  >
    {isChosen && (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
        <path d="M2 7.5 5.5 11 12 3.5" fill="none" stroke="#121512" strokeWidth="2.4" />
      </svg>
    )}
  </span>
)

/** After Select in its menu, the keyboard goes on from its picture. */
export function select(id: string): void {
  useChoiceStore.getState().toggle(id)
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-choice="${id}"]`)?.focus())
}

/** Ctrl+A chooses all that are shown, and Escape ends it. */
export function useChoosingKeys(entries: Entries): void {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const { target, key, ctrlKey, altKey, shiftKey, defaultPrevented } = event
      const isTyping = target instanceof HTMLElement && target.matches('input, textarea, select')
      const isElsewhere = document.querySelector('dialog[open], :popover-open') !== null
      if (defaultPrevented || isTyping || isElsewhere || altKey || shiftKey) return
      const { chosen, choose, end } = useChoiceStore.getState()
      if (ctrlKey && key.toLowerCase() === 'a' && entries.length > 0) {
        event.preventDefault()
        choose(entries.map((entry) => entry.key))
      } else if (key === 'Escape' && !ctrlKey && chosen.size > 0) end()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [entries])
}

/** How many are chosen, how large they are, and what can be done with all of them. */
export function ChoiceBar() {
  const choice = useChoice()
  return (
    <div aria-live="polite" className="shrink-0">
      {choice && (
        <div
          role="group"
          aria-label="Chosen videos"
          className="unfolds flex flex-wrap items-center gap-x-5 gap-y-2 bg-foreground px-4 py-2.5 text-background md:px-7"
        >
          <div className="mr-auto">
            <p className="font-semibold tabular-nums">{choice.text}</p>
            {choice.note && <p className="text-sm">{choice.note}</p>}
            {choice.problem && <p role="alert">{choice.problem}</p>}
          </div>
          <div className="-mx-2 flex flex-wrap items-center gap-1">
            {choice.there.length > 0 && (
              <>
                <Action onClick={choice.showInFolder}>Show in folder</Action>
                <Action onClick={() => useSendStore.getState().show(choice.ids)}>
                  {sendName()}
                </Action>
              </>
            )}
            {choice.saved.length > 0 && (
              <Action onClick={() => useCollectionStore.getState().showFor(choice.saved)}>
                {COLLECTIONS}
              </Action>
            )}
            <Action onClick={choice.removeAll}>Remove from list</Action>
            {choice.there.length > 0 && <Action onClick={choice.askToDelete}>Delete files</Action>}
            {choice.all && (
              <Action aria-label={CHOOSE_ALL} onClick={choice.all}>
                All
              </Action>
            )}
            <Action onClick={choice.end}>Cancel</Action>
          </div>
        </div>
      )}
    </div>
  )
}

const Action = (props: ComponentProps<'button'>) => (
  <Button
    variant="plain"
    className="hover:bg-background hover:text-foreground focus-visible:outline-background"
    {...props}
  />
)
