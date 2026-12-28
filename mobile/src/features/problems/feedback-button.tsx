import { reportWords } from '@shared/facts/problems/reports'
import { useState } from 'react'
import { MenuButton } from '../../ui/above/more-menu'
import { Button } from '../../ui/button'
import { RowBox } from '../../ui/rows/group'
import { Alert } from '../../ui/text'

/**
 * Opens the form without an account, if there is one, or the form on GitHub in the user's browser. Grabmux sends
 * nothing itself. As a "row" it stands among others.
 */
export function FeedbackButton({ variant }: { variant: 'plain' | 'quiet' | 'row' }) {
  const [problem, setProblem] = useState<string | null>(null)
  const isRow = variant === 'row'
  const button = (name: string, open: () => Promise<string | null>) => {
    const about = { children: name, onPress: () => void open().then(setProblem) }
    return isRow ? <MenuButton {...about} /> : <Button variant={variant} {...about} />
  }
  return (
    <>
      {reportWords.report && button(reportWords.report, grabmux.openReport)}
      {button(reportWords.github, grabmux.openFeedback)}
      {problem &&
        (isRow ? (
          <RowBox>
            <Alert>{problem}</Alert>
          </RowBox>
        ) : (
          <Alert>{problem}</Alert>
        ))}
    </>
  )
}
