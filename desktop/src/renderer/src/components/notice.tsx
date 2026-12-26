import { Button } from '@/components/ui/button'

interface NoticeProps {
  text: string
  rule: string
  button: string
  onAgree: () => void
}

/** Stands in the place of the video until the user has read it. */
export function Notice({ text, rule, button, onAgree }: NoticeProps) {
  return (
    <>
      <p className="text-muted-foreground">{text}</p>
      <p className="font-semibold">{rule}</p>
      <Button className="self-start" onClick={onAgree}>
        {button}
      </Button>
    </>
  )
}
