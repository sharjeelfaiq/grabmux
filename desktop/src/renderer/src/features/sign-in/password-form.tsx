import { useEffect, useRef, useState } from 'react'
import { Button } from '@/ui/button'
import { Field } from '@/ui/text-field'

/** Asks for the password of a video. It leaves this form only for the next reading. */
export function PasswordForm({ onSend }: { onSend: (password: string) => void }) {
  const [password, setPassword] = useState('')
  const field = useRef<HTMLInputElement>(null)
  // Only now is the panel around it open. Before that, nothing in it can have the focus.
  useEffect(() => field.current?.focus(), [])
  return (
    <form
      className="w-full"
      onSubmit={(event) => {
        event.preventDefault()
        if (password) onSend(password)
      }}
    >
      <Field
        label="Password of the video"
        type="password"
        ref={field}
        // It belongs to this video, not to an account.
        autoComplete="off"
        maxLength={200}
        value={password}
        onChange={({ target }) => setPassword(target.value)}
        beside={
          <Button type="submit" variant="default" disabled={!password}>
            Read the video
          </Button>
        }
      />
    </form>
  )
}
