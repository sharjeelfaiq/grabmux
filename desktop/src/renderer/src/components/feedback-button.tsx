import { reportWords } from '@shared/facts/problems/reports'
import { useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

/** Opens the form without an account, if there is one, or the form on GitHub in the user's browser. Grabmux sends nothing itself. */
export function FeedbackButton({ variant }: Pick<ComponentProps<typeof Button>, 'variant'>) {
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <>
      {reportWords.report && (
        <Button variant={variant} onClick={() => void grabmux.openReport().then(setProblem)}>
          {reportWords.report}
        </Button>
      )}
      <Button variant={variant} onClick={() => void grabmux.openFeedback().then(setProblem)}>
        {reportWords.github}
      </Button>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </>
  )
}
