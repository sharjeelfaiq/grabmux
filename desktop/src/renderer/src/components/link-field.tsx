import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@shared/ui/app-store'
import { SEARCH_NOTE, useSearchOffer } from '@shared/ui/search-store'
import { useVideoStore } from '@shared/ui/video-store'

/** The place for a link, or for words to search. It is on every page. */
export function LinkField() {
  const { link, state, changeLink, leaveLink, pasteLink, pasteSeveral } = useVideoStore()
  const search = useSearchOffer()
  const isHome = useAppStore(({ page }) => page === 'home')
  const problem = state.status === 'rejected' ? state.message : undefined

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { inputType } = event.nativeEvent as InputEvent
    changeLink(event.target.value, /^insertFrom(Paste|Drop)/.test(inputType))
  }
  // The field has one line, so it would join the links of a list into one.
  const onPaste = (event: ClipboardEvent) => {
    if (pasteSeveral(event.clipboardData.getData('text'))) event.preventDefault()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return
    if (search) search()
    else changeLink(link, true)
  }

  return (
    <div className="min-w-0 flex-1">
      <label htmlFor="link" className="sr-only">
        Video link
      </label>
      <div className="flex h-14 items-center gap-2 rounded-lg border border-input bg-muted pr-1.5 pl-4.5 focus-within:border-mark focus-within:outline focus-within:outline-mark has-aria-invalid:border-destructive has-aria-invalid:outline-destructive">
        <input
          id="link"
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground"
          autoFocus={isHome}
          autoComplete="off"
          spellCheck={false}
          maxLength={4000}
          placeholder="Paste a link or search YouTube"
          value={link}
          onChange={onChange}
          onPaste={onPaste}
          onKeyDown={onKeyDown}
          onBlur={leaveLink}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? 'link-problem' : search ? 'search-note' : undefined}
        />
        <Button
          variant="default"
          className="h-11 px-5 font-bold"
          onClick={search ?? (() => void pasteLink())}
        >
          {search ? 'Search YouTube' : 'Paste'}
        </Button>
      </div>
      {search && (
        <p id="search-note" className="mt-2 text-sm text-muted-foreground">
          {SEARCH_NOTE}
        </p>
      )}
      {problem && (
        <p id="link-problem" role="alert" className="mt-2 text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
