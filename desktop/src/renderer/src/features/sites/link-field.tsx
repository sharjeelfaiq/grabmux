import {
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FocusEvent,
  type KeyboardEvent,
} from 'react'
import { FoundBelow } from '@/features/saved/found-below'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { moveByKey } from '@/ui/menus/menu-keys'
import { cn } from '@/lib/utils'
import { useAppStore } from '@shared/ui/app/app-store'
import { useSearchOffer } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'

/** Below the field and at least as wide, but never beyond the window. In the bar that may be wider than the field. */
const BELOW = {
  large: 'inset-x-0 top-full',
  bar: 'inset-x-2 top-[anchor(bottom)] w-[max(anchor-size(width),344px)] max-w-[calc(100%-16px)] [justify-self:anchor-center] [position-anchor:--link]',
}

/** One field for a link, several links or words. It is on every page. */
export function LinkField({ isLarge }: { isLarge?: boolean }) {
  const { link, state, changeLink, leaveLink, pasteLink, pasteSeveral } = useVideoStore()
  const search = useSearchOffer()
  const isHome = useAppStore(({ page }) => page === 'home')
  const [isOpen, setIsOpen] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const problem = state.status === 'rejected' ? state.message : undefined
  const below = BELOW[isLarge ? 'large' : 'bar']
  const hasFound = isOpen && search !== null && state.status === 'empty'

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { inputType } = event.nativeEvent as InputEvent
    setIsOpen(true)
    changeLink(event.target.value, /^insertFrom(Paste|Drop)/.test(inputType))
  }
  // The field has one line, so it would join the links of a list into one.
  const onPaste = (event: ClipboardEvent) => {
    if (pasteSeveral(event.clipboardData.getData('text'))) event.preventDefault()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { key, target, currentTarget: box } = event
    // The menu of a video that was found has the same keys for itself.
    if (!hasFound || (target as HTMLElement).closest('[popover]')) return
    const lines = [...box.querySelectorAll<HTMLElement>('[role=menuitem]')].filter(
      (line) => !line.closest('[popover]'),
    )
    if (key === 'Escape') {
      // This order, because the list opens for whoever arrives in the field.
      field.current?.focus()
      setIsOpen(false)
    } else if (key === 'ArrowDown' || key === 'ArrowUp')
      moveByKey(event, [field.current!, ...lines])
    // In the field, the other keys are for writing.
    else if (lines.includes(target as HTMLElement)) moveByKey(event, lines)
  }
  const onBlur = ({ currentTarget, relatedTarget }: FocusEvent) => {
    if (!currentTarget.contains(relatedTarget)) setIsOpen(false)
  }

  return (
    <div
      className={cn('min-w-0 flex-1 [app-region:no-drag]', isLarge ? 'relative' : 'max-w-140')}
      onKeyDown={onKeyDown}
      onFocus={() => setIsOpen(true)}
      onBlur={onBlur}
    >
      <label htmlFor="link" className="sr-only">
        Video link
      </label>
      <div
        className={cn(
          '@container flex items-center bg-muted has-aria-invalid:outline-2 has-aria-invalid:outline-destructive',
          isLarge ? 'h-14 rounded-[28px] text-lg' : 'h-10 rounded-[20px] [anchor-name:--link]',
        )}
      >
        <input
          ref={field}
          id="link"
          className={cn(
            'inner h-full min-w-0 flex-1 bg-transparent text-ellipsis placeholder:text-muted-foreground',
            // Beside the button there would be only two or three letters of it.
            '@max-[180px]:placeholder:text-transparent',
            isLarge ? 'pl-6' : 'pl-4',
          )}
          autoFocus={isHome}
          autoComplete="off"
          spellCheck={false}
          maxLength={4000}
          placeholder="Paste a link or search"
          value={link}
          onChange={onChange}
          onPaste={onPaste}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            if (search) search()
            else changeLink(link, true)
          }}
          onBlur={leaveLink}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? 'link-problem' : hasFound ? 'search-note' : undefined}
        />
        {link !== '' && (
          <IconButton
            name="close"
            label="Empty the field"
            // The words need the room more.
            className="mr-1 hidden size-8 hover:bg-muted-hover @min-[190px]:grid"
            onClick={() => {
              changeLink('', true)
              field.current?.focus()
            }}
          />
        )}
        <Button
          variant="default"
          className={cn('h-full font-bold', isLarge ? 'rounded-[28px] px-7' : 'px-5')}
          onClick={() => void pasteLink()}
        >
          Paste
        </Button>
      </div>
      {hasFound && <FoundBelow className={below} onDone={() => setIsOpen(false)} />}
      {problem && (
        <p
          id="link-problem"
          role="alert"
          className={cn(
            'absolute mt-2 rounded-lg border border-border bg-card px-4 py-3 text-destructive',
            below,
          )}
        >
          {problem}
        </p>
      )}
    </div>
  )
}
