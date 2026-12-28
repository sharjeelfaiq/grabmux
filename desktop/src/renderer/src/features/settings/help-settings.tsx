import { useState } from 'react'
import { reportWords } from '@shared/facts/problems/reports'
import { HealthReport } from './health-report'
import { FeedbackButton } from '@/features/problems/feedback-button'
import { Buttons, Note, Problem, SettingLine } from '../../ui/line'
import { LineButton } from '@/ui/line-button'
import { useAppStore } from '@shared/ui/app/app-store'

/** Where to look when something is not clear. */
export function HelpSettings() {
  const openPage = useAppStore((state) => state.openPage)
  const [problem, setProblem] = useState<string | null>(null)
  const openHelp = async () => setProblem(await grabmux.openWebsite({ page: 'help' }))
  return (
    <>
      <LineButton name="Which sites work" onClick={() => openPage('sites')} />
      <LineButton
        name="Help"
        value="In your browser"
        aria-label="Help, opens in your browser"
        onClick={() => void openHelp()}
      />
      {problem && <Problem>{problem}</Problem>}
      <SettingLine name="Feedback">
        <Note>Report a problem, suggest a change or say what worked. {reportWords.inSettings}</Note>
        <Buttons>
          <FeedbackButton />
        </Buttons>
      </SettingLine>
      <HealthReport />
      <LineButton name="About and licences" onClick={() => openPage('about')} />
    </>
  )
}
