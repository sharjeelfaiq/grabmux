import type { CopiedLinks, SessionReply } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { qualityName, type QualityChoice } from '@shared/quality'
import type { Theme } from '@shared/theme'
import { useAppStore } from '@shared/ui/app-store'
import { useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'
import { AppVersion } from '../components/app-update'
import { EngineVersions } from '../components/engine-versions'
import { FeedbackButton } from '../components/feedback-button'
import { CONTAINER_CHOICES } from '../components/format-picker'
import { PageLayout } from '../components/page-layout'
import { Row, WithAction } from '../components/rows'
import { ChangeFolderButton, SaveFolderPath } from '../components/save-folder'
import { askForNotifications, canNotify } from '../store/notification-permission'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { Lines } from '../ui/layout'
import { Select } from '../ui/select'
import { Alert, Text } from '../ui/text'

const RESOLUTIONS = [2160, 1440, 1080, 720, 480, 360]
const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'compatible' },
  { kind: 'best' },
  ...RESOLUTIONS.map((resolution) => ({ kind: 'resolution' as const, resolution })),
  { kind: 'audio' },
  { kind: 'audio', format: 'm4a' },
]
function valueOf(choice: QualityChoice): string {
  if (choice.kind === 'resolution') return `${choice.resolution}`
  return choice.kind === 'audio' && choice.format ? choice.format : choice.kind
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Same as the phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const COPIED_LINKS: { value: CopiedLinks; label: string }[] = [
  { value: 'fill', label: 'On' },
  { value: 'off', label: 'Off' },
]

const NOTIFICATIONS = [
  { value: true, label: 'On' },
  { value: false, label: 'Off' },
]

export function SettingsPage() {
  const { settings, setDefaultQuality, setDefaultContainer, setTheme, setCopiedLinks, openPage } =
    useAppStore()
  if (!settings) return <PageLayout title="Settings">{null}</PageLayout>
  return (
    <PageLayout title="Settings">
      <Lines>
        {[
          <Row key="folder" name="Save folder">
            <WithAction action={<ChangeFolderButton />}>
              <SaveFolderPath />
            </WithAction>
          </Row>,
          <Row key="quality" name="Default quality">
            <Select
              label="Default quality"
              value={valueOf(settings.defaultQuality)}
              options={DEFAULT_QUALITIES.map((choice) => ({
                value: valueOf(choice),
                label: qualityName(choice),
              }))}
              onChange={(value) => {
                const picked = DEFAULT_QUALITIES.find((choice) => valueOf(choice) === value)
                if (picked) void setDefaultQuality(picked)
              }}
            />
            <Text size="small" tone="muted">
              If a video does not have the chosen resolution, Grabmux uses the next lower one and
              tells you before the download starts. If it has no M4A sound, the original format is
              used.
            </Text>
          </Row>,
          <Row key="format" name="Default format">
            <RadioChoices
              label="Default format"
              choices={CONTAINER_CHOICES}
              chosen={settings.defaultContainer}
              onChange={(container) => void setDefaultContainer(container)}
            />
            <Text size="small" tone="muted">
              Used for Best quality and for a chosen resolution.
            </Text>
          </Row>,
          <Row key="theme" name="Theme">
            <RadioChoices
              label="Theme"
              choices={THEMES}
              chosen={settings.theme}
              onChange={(theme) => void setTheme(theme)}
            />
          </Row>,
          <Row key="copied" name="Copied links">
            <RadioChoices<CopiedLinks>
              label="Copied links"
              choices={COPIED_LINKS}
              chosen={settings.copiedLinks === 'off' ? 'off' : 'fill'}
              onChange={(copiedLinks) => void setCopiedLinks(copiedLinks)}
            />
            <Text size="small" tone="muted">
              When you open Grabmux after copying a video link, the link is already filled in.
              Android may tell you that Grabmux read what you copied. Anything else that you copied
              is ignored and never kept.
            </Text>
          </Row>,
          <NotificationsRow key="notifications" isOn={settings.notifications} />,
          <Row key="engine" name="Download engine">
            <EngineVersions />
          </Row>,
          <Row key="app" name={APP_NAME}>
            <AppVersion />
          </Row>,
          <Row key="feedback" name="Feedback">
            <WithAction action={<FeedbackButton />}>
              <Text>Report a problem, suggest a change or say what worked.</Text>
              <Text size="small" tone="muted">
                The form opens in your browser. It needs a free GitHub account, and your answers are
                public. Read a log before you share it.
              </Text>
            </WithAction>
          </Row>,
          <SignInRow key="sign-in" />,
        ]}
      </Lines>
      <Button variant="link" style={{ alignSelf: 'flex-start' }} onPress={() => openPage('about')}>
        About and licences
      </Button>
    </PageLayout>
  )
}

function NotificationsRow({ isOn }: { isOn: boolean }) {
  const setNotifications = useAppStore((state) => state.setNotifications)
  const [isAllowed, setIsAllowed] = useState(true)
  useEffect(() => {
    const look = () => void canNotify().then(setIsAllowed)
    look()
    // The user may have changed it in Android's own settings.
    const change = AppState.addEventListener('change', look)
    return () => change.remove()
  }, [])
  return (
    <Row name="Notifications">
      <RadioChoices
        label="Notifications"
        choices={NOTIFICATIONS}
        chosen={isOn}
        onChange={(notifications) =>
          void setNotifications(notifications)
            .then(() => (notifications ? askForNotifications() : undefined))
            .then(canNotify)
            .then(setIsAllowed)
        }
      />
      <Text size="small" tone="muted">
        Grabmux tells you when a download or the queue ends while another app is in front.
      </Text>
      {isOn && !isAllowed && (
        <WithAction
          action={
            <Button onPress={() => void Linking.openSettings()}>Open Android's settings</Button>
          }
        >
          <Text>Android does not allow Grabmux to show notifications.</Text>
        </WithAction>
      )}
    </Row>
  )
}

/** Shown only when there is a sign-in to delete. */
function SignInRow() {
  const [session, setSession] = useState<SessionReply | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  useEffect(() => void grabmux.getSession().then(setSession), [])
  const remove = async () => {
    try {
      setSession(await grabmux.deleteSession())
    } catch {
      setHasFailed(true)
    }
  }
  if (!session?.isSaved) return null
  return (
    <Row name="YouTube sign-in">
      <WithAction action={<Button onPress={() => void remove()}>Delete sign-in</Button>}>
        <Text>A sign-in is saved on this phone. It is encrypted and sent only to YouTube.</Text>
      </WithAction>
      {hasFailed && (
        <Alert>The sign-in could not be deleted. Close Grabmux, open it and try again.</Alert>
      )}
    </Row>
  )
}
