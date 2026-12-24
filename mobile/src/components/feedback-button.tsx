import { useState, type ComponentProps } from 'react'
import { Button } from '../ui/button'
import { Alert } from '../ui/text'

/** Opens the form on GitHub in the user's browser. Grabmux sends nothing itself. */
export function FeedbackButton({ variant }: Pick<ComponentProps<typeof Button>, 'variant'>) {
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <>
      <Button variant={variant} onPress={() => void grabmux.openFeedback().then(setProblem)}>
        Open the feedback form
      </Button>
      {problem && <Alert>{problem}</Alert>}
    </>
  )
}
