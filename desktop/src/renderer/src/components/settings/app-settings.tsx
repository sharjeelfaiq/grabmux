import { APP_NAME } from '@shared/app-info'
import { reportWords } from '@shared/reports'
import { AppVersion } from '@/components/app-update'
import { BackupRow } from '@/components/settings/backup'
import { LinkFileRow } from '@/components/settings/link-file'
import { EngineVersions } from '@/components/engine-versions'
import { FeedbackButton, HelpButton } from '@/components/feedback-button'
import { Row, Rows } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { RadioChoices } from '@/components/ui/radio-choices'
import { useAppStore } from '@shared/ui/app-store'
import { themeChoices } from '@shared/ui/settings-choices'

const THEMES = themeChoices('Same as Windows')

export function AppSettings() {
  const { settings, setTheme, openPage } = useAppStore()
  if (!settings) return null
  return (
    <Rows>
      <Row
        name="Theme"
        control={
          <RadioChoices
            label="Theme"
            choices={THEMES}
            chosen={settings.theme}
            onChange={(theme) => void setTheme(theme)}
          />
        }
      />
      <AppVersion />
      <EngineVersions />
      <BackupRow />
      <LinkFileRow />
      <Row
        name="Help"
        note="Guides, and what each message of Grabmux means. The help opens in your browser."
        control={<HelpButton />}
      />
      <Row
        name="Feedback"
        note={`Report a problem, suggest a change or say what worked. ${reportWords.inSettings}`}
        control={<FeedbackButton />}
      />
      <Row
        name={`About ${APP_NAME}`}
        note="The licences of Grabmux and of everything in it."
        control={<Button onClick={() => openPage('about')}>About and licences</Button>}
      />
    </Rows>
  )
}
