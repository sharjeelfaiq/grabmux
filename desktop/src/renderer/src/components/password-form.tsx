import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'

/** Asks for the password of a video. It leaves this form only for the next reading. */
export function PasswordForm({ onSend }: { onSend: (password: string) => void }) {
  const [password, setPassword] = useState('')
  const field = useRef<HTMLInputElement>(null)
  // Only now is the panel around it open. Before that, nothing in it can have the focus.
  useEffect(() => field.current?.focus(), [])
  return (
    <form
      className="flex w-full flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (password) onSend(password)
      }}
    >
      <label className="min-w-48 flex-1">
        <span className="mb-1 block text-[13px] text-muted-foreground">Password of the video</span>
        <TextField
          type="password"
          ref={field}
          // It belongs to this video, not to an account.
          autoComplete="off"
          maxLength={200}
          className="w-full"
          value={password}
          onChange={({ target }) => setPassword(target.value)}
        />
      </label>
      <Button type="submit" variant="default" disabled={!password}>
        Read the video
      </Button>
    </form>
  )
}
