import type { ChangeEvent, KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useVideoStore } from '@/store/video-store'

export function LinkField() {
  const { link, state, changeLink, leaveLink, pasteLink } = useVideoStore()
  const problem = state.status === 'rejected' ? state.message : undefined

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { inputType } = event.nativeEvent as InputEvent
    changeLink(event.target.value, /^insertFrom(Paste|Drop)/.test(inputType))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') changeLink(link, true)
  }

  return (
    <div>
      <label htmlFor="link" className="mb-1 block font-semibold">
        YouTube link
      </label>
      <div className="flex gap-2">
        <Input
          id="link"
          className="flex-1"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          maxLength={4000}
          placeholder="https://www.youtube.com/watch?v="
          value={link}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onBlur={leaveLink}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem && 'link-problem'}
        />
        <Button onClick={() => void pasteLink()}>Paste</Button>
      </div>
      {problem && (
        <p id="link-problem" role="alert" className="mt-2 text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
