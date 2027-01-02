import { FUNCTIONS } from '@shared/facts/app/functions'
import { reportWords } from '@shared/facts/problems/reports'
import { WHAT_IT_CAN_DO } from '@shared/ui/guide/function-list'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useAppStore } from '@shared/ui/app/app-store'
import { useMemory } from '@shared/ui/saved/saved-before'
import { useAppUpdateStore } from '@shared/ui/app/app-update-store'
import { useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'
import { askForNotifications, canNotify } from '../app/notification-permission'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { LineButton } from '../../ui/rows/line-button'
import { Alert, Text } from '../../ui/text'
import { AppVersion } from '../app/app-update'
import { EngineVersions } from '../engines/engine-versions'
import { ForAFriend } from './for-a-friend'
import { HealthReport } from './health-report'
import { FeedbackButton } from '../problems/feedback-button'
import { BackupLine } from './backup'
import { DevicesLine } from './devices'
import { Group, RowBox } from '../../ui/rows/group'
import { SettingLine, SwitchLine } from '../../ui/rows/line'
import { LinkFileLine } from './link-file'
import { SignInSettings } from './sign-in-settings'
import { Refused } from './refused'
import { SoundSettings } from './sound-settings'
import { StatusBarSetting } from './status-bar-setting'
import { ThemeSetting } from './theme-setting'
import { WholeBackupLine } from './whole-backup'

export function AppSettings() {
  const { settings, setCopiedLinks, setSharePanel, openPage } = useAppStore()
  const { status } = useAppUpdateStore()
  if (!settings) return null
  return (
    <Group title="App">
      <ThemeSetting settings={settings} />
      <SwitchLine
        name="Use copied links"
        note="When you open Grabmux after copying a video link, the link is already filled in. Android may tell you that Grabmux read what you copied. Anything else that you copied is ignored and never kept."
        isOn={settings.copiedLinks !== 'off'}
        onChange={(isOn) => void setCopiedLinks(isOn ? 'fill' : 'off')}
      />
      <SwitchLine
        name="Show a small panel when sharing"
        note="When you share a link to Grabmux, you choose the quality above the other app and stay there. Without it, all of Grabmux opens."
        isOn={settings.sharePanel}
        onChange={(isOn) => void setSharePanel(isOn)}
      />
      <Notifications isOn={settings.notifications} />
      <StatusBarSetting isOn={settings.statusBar} />
      <SoundSettings settings={settings} />
      <SignInSettings />
      <SettingLine
        name={FUNCTIONS.versions.name}
        value={status?.update ? `${status.update} is available` : status?.installed}
      >
        <AppVersion />
        <EngineVersions />
      </SettingLine>
      <LineButton name={FUNCTIONS.appsPage.name} onPress={() => openPage('apps')} />
    </Group>
  )
}

function Notifications({ isOn }: { isOn: boolean }) {
  const setNotifications = useAppStore((state) => state.setNotifications)
  const [isAllowed, setIsAllowed] = useState(true)
  useEffect(() => {
    const look = () => void canNotify().then(setIsAllowed)
    look()
    // The user may have changed it in Android's own settings.
    const change = AppState.addEventListener('change', look)
    return () => change.remove()
  }, [])
  const change = async (notifications: boolean) => {
    await setNotifications(notifications)
    if (notifications) await askForNotifications()
    setIsAllowed(await canNotify())
  }
  return (
    <>
      <SwitchLine
        name="Notifications"
        note="Grabmux tells you when a download or the queue ends while another app is in front."
        isOn={isOn}
        onChange={(isOn) => void change(isOn)}
      />
      {isOn && !isAllowed && (
        <Refused what="to show notifications" onOpen={() => void Linking.openSettings()} />
      )}
    </>
  )
}

/** What Grabmux knows, and what can be taken along. */
export function ListSettings() {
  return (
    <Group title="Lists">
      <Memory />
      <LinkFileLine />
      <DevicesLine />
      <BackupLine />
      <WholeBackupLine />
    </Group>
  )
}

function Memory() {
  const { count, note, isEmpty, forget, load, problem } = useMemory()
  useEffect(() => void load(), [load])
  return (
    <SettingLine name="Videos you saved before" value={count > 0 ? `${count}` : 'None'}>
      <Text>{note}</Text>
      {problem && <Alert>{problem}</Alert>}
      <Button disabled={isEmpty} onPress={() => void forget()}>
        Forget these videos
      </Button>
    </SettingLine>
  )
}

export function HelpSettings() {
  const openPage = useAppStore((state) => state.openPage)
  const showFunctions = useGuideStore((state) => state.show)
  const [problem, setProblem] = useState<string | null>(null)
  const openHelp = async () => setProblem(await grabmux.openWebsite({ page: 'help' }))
  return (
    <Group title="Help">
      <LineButton name={WHAT_IT_CAN_DO} onPress={() => showFunctions('settings')} />
      <LineButton name="Which sites work" onPress={() => openPage('sites')} />
      <LineButton
        name="Help"
        label="Help, opens in your browser"
        value="In your browser"
        onPress={() => void openHelp()}
      />
      {problem && (
        <RowBox>
          <Alert>{problem}</Alert>
        </RowBox>
      )}
      <SettingLine name="Feedback">
        <Text>Report a problem, suggest a change or say what worked. {reportWords.inSettings}</Text>
        <Wrap>
          <FeedbackButton variant="quiet" />
        </Wrap>
      </SettingLine>
      <ForAFriend />
      <HealthReport />
      <LineButton name="About and licences" onPress={() => openPage('about')} />
    </Group>
  )
}
