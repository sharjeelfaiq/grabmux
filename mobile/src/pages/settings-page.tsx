import type { CopiedLinks } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { qualityName, type QualityChoice } from '@shared/quality'
import { reportWords } from '@shared/reports'
import { SITES, type Site } from '@shared/sites'
import { useAppStore } from '@shared/ui/app-store'
import {
  AUDIO_CHOICES,
  CHAPTERS_NOTE,
  CONTAINER_CHOICES,
  COVER_NOTE,
  FILE_DETAILS_NOTE,
  ON_OR_OFF,
  qualityValue,
  RESOLUTION_CHOICES,
  SOUND_COVERS,
  themeChoices,
} from '@shared/ui/settings-choices'
import { createSavedSessions } from '@shared/ui/sign-in'
import { useEffect, useState } from 'react'
import { AppState, Linking } from 'react-native'
import { AppVersion } from '../components/app-update'
import { EngineVersions } from '../components/engine-versions'
import { FeedbackButton, HelpButton } from '../components/feedback-button'
import { PageLayout } from '../components/page-layout'
import { Row, WithAction } from '../components/rows'
import { ChangeFolderButton, SaveFolderPath } from '../components/save-folder'
import { askForNotifications, canNotify } from '../store/notification-permission'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { Lines } from '../ui/layout'
import { Select } from '../ui/select'
import { Alert, Text } from '../ui/text'

const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'compatible' },
  { kind: 'best' },
  ...RESOLUTION_CHOICES,
  ...AUDIO_CHOICES,
]
const THEMES = themeChoices('Same as the phone')

const COPIED_LINKS: { value: CopiedLinks; label: string }[] = [
  { value: 'fill', label: 'On' },
  { value: 'off', label: 'Off' },
]

export function SettingsPage() {
  const [useSavedSessions] = useState(createSavedSessions)
  const { saved, failed, load, remove } = useSavedSessions()
  useEffect(() => void load(), [load])
  const {
    settings,
    setDefaultQuality,
    setDefaultContainer,
    setTheme,
    setCopiedLinks,
    setOnlyFreeConnection,
    setFileDetails,
    setChapters,
    setCover,
    openPage,
  } = useAppStore()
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
              value={qualityValue(settings.defaultQuality)}
              options={DEFAULT_QUALITIES.map((choice) => ({
                value: qualityValue(choice),
                label: qualityName(choice),
              }))}
              onChange={(value) => {
                const picked = DEFAULT_QUALITIES.find((choice) => qualityValue(choice) === value)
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
          <Row key="details" name="Details in the file">
            <RadioChoices
              label="Details in the file"
              choices={ON_OR_OFF}
              chosen={settings.fileDetails}
              onChange={(isOn) => void setFileDetails(isOn)}
            />
            <Text size="small" tone="muted">
              {FILE_DETAILS_NOTE}
            </Text>
          </Row>,
          <Row key="chapters" name="Chapters in the file">
            <RadioChoices
              label="Chapters in the file"
              choices={ON_OR_OFF}
              chosen={settings.chapters}
              onChange={(isOn) => void setChapters(isOn)}
            />
            <Text size="small" tone="muted">
              {CHAPTERS_NOTE}
            </Text>
          </Row>,
          <Row key="sound-cover" name="Cover of sound files">
            <RadioChoices
              label="Cover of sound files"
              choices={SOUND_COVERS}
              chosen={settings.soundCover}
              onChange={(soundCover) => void setCover({ soundCover })}
            />
            <Text size="small" tone="muted">
              {COVER_NOTE}
            </Text>
          </Row>,
          <Row key="video-cover" name="Cover of videos">
            <RadioChoices
              label="Cover of videos"
              choices={ON_OR_OFF}
              chosen={settings.videoCover}
              onChange={(videoCover) => void setCover({ videoCover })}
            />
          </Row>,
          <Row key="data" name="Download only on Wi-Fi">
            <RadioChoices
              label="Download only on Wi-Fi"
              choices={ON_OR_OFF}
              chosen={settings.onlyFreeConnection}
              onChange={(only) => void setOnlyFreeConnection(only)}
            />
            <Text size="small" tone="muted">
              Downloads then wait while you use mobile data, or a Wi-Fi that costs data, such as
              another phone's hotspot. You can still allow a single video. Reading the details of a
              video always works.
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
          <Row key="help" name="Help">
            <WithAction action={<HelpButton />}>
              <Text>Guides, and what each message of Grabmux means.</Text>
              <Text size="small" tone="muted">
                The help opens in your browser.
              </Text>
            </WithAction>
          </Row>,
          <Row key="feedback" name="Feedback">
            <WithAction action={<FeedbackButton />}>
              <Text>Report a problem, suggest a change or say what worked.</Text>
              <Text size="small" tone="muted">
                {reportWords.inSettings}
              </Text>
            </WithAction>
          </Row>,
          ...saved.map((site) => (
            <SignInRow
              key={`sign-in-${site}`}
              site={site}
              hasFailed={failed === site}
              onDelete={() => void remove(site)}
            />
          )),
        ]}
      </Lines>
      <Button variant="link" style={{ alignSelf: 'flex-start' }} onPress={() => openPage('sites')}>
        Which sites work
      </Button>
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
        choices={ON_OR_OFF}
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

interface SignInRowProps {
  site: Site
  hasFailed: boolean
  onDelete: () => void
}

function SignInRow({ site, hasFailed, onDelete }: SignInRowProps) {
  const name = SITES[site]
  return (
    <Row name={`${name} sign-in`}>
      <WithAction
        action={
          <Button accessibilityLabel={`Delete sign-in: ${name}`} onPress={onDelete}>
            Delete sign-in
          </Button>
        }
      >
        <Text>A sign-in is saved on this phone. It is encrypted and sent only to {name}.</Text>
      </WithAction>
      {hasFailed && (
        <Alert>The sign-in could not be deleted. Close Grabmux, open it and try again.</Alert>
      )}
    </Row>
  )
}
