import { reportWords } from '@shared/reports'
import { useState, type ComponentProps } from 'react'
import { Button } from '../ui/button'
import { Alert } from '../ui/text'

/** Opens the form without an account, if there is one, or the form on GitHub in the user's browser. Grabmux sends nothing itself. */
export function FeedbackButton({ variant }: Pick<ComponentProps<typeof Button>, 'variant'>) {
  const [problem, setProblem] = useState<string | null>(null)
  return (
    <>
      {reportWords.report && (
        <Button variant={variant} onPress={() => void grabmux.openReport().then(setProblem)}>
          {reportWords.report}
        </Button>
      )}
      <Button variant={variant} onPress={() => void grabmux.openFeedback().then(setProblem)}>
        {reportWords.github}
      </Button>
      {problem && <Alert>{problem}</Alert>}
    </>
  )
}

/** Opens the help of the website in the user's browser. */
export function HelpButton() {
  const [problem, setProblem] = useState<string | null>(null)
  const open = async () => setProblem(await grabmux.openWebsite({ page: 'help' }))
  return (
    <>
      <Button onPress={() => void open()}>Open the help</Button>
      {problem && <Alert>{problem}</Alert>}
    </>
  )
}
