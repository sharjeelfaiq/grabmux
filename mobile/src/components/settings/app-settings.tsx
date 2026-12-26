import { APP_NAME } from '@shared/app-info'
import { reportWords } from '@shared/reports'
import { useAppStore } from '@shared/ui/app-store'
import { themeChoices } from '@shared/ui/settings-choices'
import { Button } from '../../ui/button'
import { RadioChoices } from '../../ui/choice'
import { Lines, Wrap } from '../../ui/layout'
import { AppVersion } from '../app-update'
import { EngineVersions } from '../engine-versions'
import { FeedbackButton, HelpButton } from '../feedback-button'
import { Row } from '../rows'
import { BackupRow } from './backup'
import { LinkFileRow } from './link-file'

const THEMES = themeChoices('Same as the phone')

export function AppSettings() {
  const { settings, setTheme, openPage } = useAppStore()
  if (!settings) return null
  return (
    <Lines>
      {[
        <Row key="theme" name="Theme">
          <RadioChoices
            label="Theme"
            choices={THEMES}
            chosen={settings.theme}
            onChange={(theme) => void setTheme(theme)}
          />
        </Row>,
        <AppVersion key="version" />,
        <EngineVersions key="engine" />,
        <BackupRow key="backup" />,
        <LinkFileRow key="links" />,
        <Row
          key="help"
          name="Help"
          note="Guides, and what each message of Grabmux means. The help opens in your browser."
        >
          <HelpButton />
        </Row>,
        <Row
          key="feedback"
          name="Feedback"
          note={`Report a problem, suggest a change or say what worked. ${reportWords.inSettings}`}
        >
          <Wrap>
            <FeedbackButton variant="quiet" />
          </Wrap>
        </Row>,
        <Row
          key="about"
          name={`About ${APP_NAME}`}
          note="The licences of Grabmux and of everything in it."
        >
          <Button onPress={() => openPage('about')}>About and licences</Button>
        </Row>,
      ]}
    </Lines>
  )
}
