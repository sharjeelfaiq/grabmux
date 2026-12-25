import { useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

type Variant = Pick<ComponentProps<typeof Button>, 'variant'>

/** Opens the form on GitHub in the user's browser. Grabmux sends nothing itself. */
export function FeedbackButton({ variant }: Variant) {
  return (
    <BrowserButton
      variant={variant}
      label="Open the feedback form"
      open={() => window.grabmux.openFeedback()}
    />
  )
}

/** Opens the help of the website in the user's browser. */
export function HelpButton() {
  return (
    <BrowserButton
      label="Open the help"
      open={() => window.grabmux.openWebsite({ page: 'help' })}
    />
  )
}

interface BrowserButtonProps extends Variant {
  label: string
  /** Answers with a problem or null. */
  open: () => Promise<string | null>
}

function BrowserButton({ variant, label, open }: BrowserButtonProps) {
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <>
      <Button variant={variant} onClick={() => void open().then(setProblem)}>
        {label}
      </Button>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </>
  )
}
