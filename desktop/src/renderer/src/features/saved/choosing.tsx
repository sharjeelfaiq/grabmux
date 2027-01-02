import { MENU_GROUPS, type MenuGroupName } from '@shared/ui/common/menu-groups'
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
import { useEffect, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { opensMenu } from '@/ui/menus/menu-box'
import { growing, TickSign } from '@/ui/choice'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/menus/more-menu'
import { hasMenu } from '@/ui/menus/right-click'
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
  // A picture that comes into view while others are chosen already stands still.
  const [wasChoosing] = useState(isChoosing)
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
        'on-picture relative block w-full rounded-lg hover:outline-2 hover:outline-offset-2 hover:outline-input',
        props.className,
      )}
    >
      {children}
      {isChoosing && <Mark isChosen={isChosen} isNew={!wasChoosing} />}
    </button>
  )
}

/** A frame and a tick in the corner of the picture, readable on every one. */
function Mark({ isChosen, isNew }: { isChosen: boolean; isNew: boolean }) {
  const state = { ...growing(isChosen), 'data-new': isNew ? '' : undefined }
  return (
    <>
      <span
        {...state}
        // The line inside parts it from a picture in the same colour.
        className="grows absolute inset-0 rounded-[inherit] border-4 border-mark inset-shadow-[0_0_0_2px_var(--color-background)] scale-100!"
      />
      <span className="absolute top-2 left-2 size-6.5 rounded-full border-2 border-tag-foreground bg-tag">
        <span
          {...state}
          className="grows absolute -inset-0.5 grid place-items-center rounded-full bg-primary text-primary-foreground"
        >
          <TickSign />
        </span>
      </span>
    </>
  )
}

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

const CHOICE_MENU = 'choice-menu'

/** A right click on one of several chosen offers what the bar offers. On another one, it is chosen instead of them. */
export function useRowMenu(id: string) {
  const isChoosing = useIsChoosing()
  const isChosen = useIsChosen(id)
  const choose = useChoiceStore((state) => state.choose)
  return {
    ...hasMenu(isChoosing ? CHOICE_MENU : undefined),
    onContextMenu: isChoosing && !isChosen ? () => choose([id]) : undefined,
  }
}

interface ChoiceAction {
  name: string
  group: MenuGroupName
  run: () => void
  /** Goes into the menu first, where there is no room for all of them. */
  isSeldom?: true
}

const [OPEN] = MENU_GROUPS

/** What can be done with all that are chosen, the most used first. */
function actionsFor(choice: NonNullable<ReturnType<typeof useChoice>>): ChoiceAction[] {
  const { there, saved, ids } = choice
  const showFor = () => useCollectionStore.getState().showFor(saved)
  return [
    ...(there.length > 0
      ? [
          { name: 'Show in folder', group: OPEN, run: choice.showInFolder },
          { name: sendName(), group: OPEN, run: () => useSendStore.getState().show(ids) },
        ]
      : []),
    ...(saved.length > 0
      ? [{ name: COLLECTIONS, group: 'Change', run: showFor, isSeldom: true } as const]
      : []),
    { name: 'Remove from list', group: 'Remove', run: choice.removeAll, isSeldom: true },
    ...(there.length > 0
      ? [{ name: 'Delete files', group: 'Delete', run: choice.askToDelete } as const]
      : []),
  ]
}

/**
 * Ends the choosing, says how many are chosen and how large they are, and has what can be done with all of them.
 * Removing and deleting stand apart at the end. What finds no room in one line is in the menu.
 */
export function ChoiceBar() {
  const choice = useChoice()
  const actions = choice ? actionsFor(choice) : []
  const isLeaving = ({ group }: ChoiceAction) => group === 'Remove' || group === 'Delete'
  const drawn = (some: ChoiceAction[]) =>
    some.map(({ name, group, run, isSeldom }) => (
      <Button
        key={name}
        variant="plain"
        onClick={run}
        className={cn(
          isSeldom ? 'max-[940px]:hidden' : 'max-[740px]:hidden',
          group === 'Delete' && 'text-destructive',
        )}
      >
        {name}
      </Button>
    ))
  // The menu, which a right click opens too, has everything.
  const ways: Pick<ChoiceAction, 'name' | 'group' | 'run'>[] = choice
    ? [
        ...actions,
        ...(choice.all ? [{ name: CHOOSE_ALL, group: OPEN, run: choice.all }] : []),
        { name: 'Cancel', group: OPEN, run: choice.end },
      ]
    : []
  return (
    <div aria-live="polite" className="shrink-0">
      {choice && (
        <div
          role="group"
          aria-label="Chosen videos"
          className="unfolds flex items-center gap-1 border-t border-transparent bg-background px-4 py-2.5 text-foreground scheme-dark md:px-5 dark:scheme-light"
        >
          <IconButton name="close" label="Cancel" onClick={choice.end} />
          <div className="mx-2 min-w-0">
            <p className="font-semibold tabular-nums">{choice.text}</p>
            {choice.note && <p className="text-sm">{choice.note}</p>}
            {choice.problem && <p role="alert">{choice.problem}</p>}
          </div>
          {choice.all && (
            <Button variant="plain" aria-label={CHOOSE_ALL} onClick={choice.all}>
              All
            </Button>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {drawn(actions.filter((action) => !isLeaving(action)))}
            <span className="w-5 max-[740px]:hidden" />
            {drawn(actions.filter(isLeaving))}
            <IconButton
              name="more"
              label={`More: ${choice.text}`}
              tip="More"
              className="min-[940px]:hidden"
              {...opensMenu(CHOICE_MENU)}
            />
          </div>
        </div>
      )}
      {choice && (
        <MoreMenu id={CHOICE_MENU} title={choice.text} hasButton={false}>
          {MENU_GROUPS.map((group) => (
            <MenuGroup key={group} name={group}>
              {ways
                .filter((way) => way.group === group)
                .map(({ name, run }) => (
                  <MenuButton key={name} isDeleting={group === 'Delete'} onClick={run}>
                    {name}
                  </MenuButton>
                ))}
            </MenuGroup>
          ))}
        </MoreMenu>
      )}
    </div>
  )
}
