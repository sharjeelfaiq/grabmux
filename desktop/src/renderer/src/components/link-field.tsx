import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useIsCopiedLink } from '@shared/ui/copied-link'
import { useVideoStore } from '@shared/ui/video-store'

/** Large on the start page. The field itself stays the same one, so it keeps the focus. */
export function LinkField({ isLarge }: { isLarge: boolean }) {
  const { link, state, changeLink, leaveLink, pasteLink, pasteSeveral } = useVideoStore()
  const isCopied = useIsCopiedLink()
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
    if (event.key === 'Enter') changeLink(link, true)
  }

  return (
    <div>
      <label htmlFor="link" className="sr-only">
        YouTube link
      </label>
      <div className="flex gap-2">
        <Input
          id="link"
          className={cn('flex-1', isLarge && 'min-h-12 px-4 text-[17px] md:min-h-14')}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          maxLength={4000}
          placeholder="https://www.youtube.com/watch?v="
          value={link}
          onChange={onChange}
          onPaste={onPaste}
          onKeyDown={onKeyDown}
          onBlur={leaveLink}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem && 'link-problem'}
        />
        <Button
          variant={isLarge ? 'default' : 'outline'}
          className={cn(isLarge && 'min-h-12 px-5 text-[17px] md:min-h-14 md:px-6')}
          onClick={() => void pasteLink()}
        >
          {isLarge ? 'Paste link' : 'Paste'}
        </Button>
      </div>
      {isCopied && (
        <p className="mt-2 text-[13px] text-muted-foreground">
          This is the link that you copied. You can switch this off in Settings.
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
