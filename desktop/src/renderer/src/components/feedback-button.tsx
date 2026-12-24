import { useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

/** Opens the form on GitHub in the user's browser. Grabmux sends nothing itself. */
export function FeedbackButton({ variant }: Pick<ComponentProps<typeof Button>, 'variant'>) {
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <>
      <Button variant={variant} onClick={() => void window.grabmux.openFeedback().then(setProblem)}>
        Open the feedback form
      </Button>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </>
  )
}
