import { useEffect } from 'react'
import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { NAME_NOTE, nameChoices, useNameExample } from '@shared/ui/files/name-choices'
import { MAX_VIDEO_NAME } from '@shared/facts/files/video-name'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'

/** Another name for a video before it is saved. */
export function NameForm({ video, choices }: { video: Video; choices: Choices }) {
  const { file, show } = useNameExample()
  const name = nameChoices(video, choices)
  const value = name?.value ?? ''
  useEffect(() => void show(video, value), [show, video, value])
  if (!name) return null
  return (
    <div className="grid justify-items-start gap-4">
      <label className="grid w-full gap-1.5 font-semibold">
        Name
        <TextField
          className="font-normal"
          dir="auto"
          value={value}
          maxLength={MAX_VIDEO_NAME}
          onChange={({ target }) => name.change(target.value)}
        />
      </label>
      {file && (
        <p className="wrap-anywhere">
          Name of the file: <bdi>{file}</bdi>
        </p>
      )}
      <p className="text-sm text-muted-foreground">{NAME_NOTE}</p>
      {name.reset && <Button onClick={name.reset}>Undo changes</Button>}
    </div>
  )
}
