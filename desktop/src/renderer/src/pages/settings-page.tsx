import { useEffect, useState } from 'react'
import type { CopiedLinks } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { qualityName, type QualityChoice } from '@shared/quality'
import { AppVersion } from '@/components/app-update'
import { EngineVersions } from '@/components/engine-versions'
import { reportWords } from '@shared/reports'
import { FeedbackButton, HelpButton } from '@/components/feedback-button'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows, WithAction } from '@/components/rows'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { useAppStore } from '@shared/ui/app-store'
import { createSavedSessions } from '@shared/ui/sign-in'
import { SITES } from '@shared/sites'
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

const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'best' },
  ...RESOLUTION_CHOICES,
  { kind: 'compatible' },
  ...AUDIO_CHOICES,
]
const THEMES = themeChoices('Same as Windows')

const DATA_USE = [
  { value: false, label: 'Any connection' },
  { value: true, label: 'Only without a data limit' },
]

const COPIED_LINKS: { value: CopiedLinks; label: string }[] = [
  { value: 'fill', label: 'Fill in when I open Grabmux' },
  { value: 'notify', label: 'Also tell me at once' },
  { value: 'off', label: 'Off' },
]

export function SettingsPage() {
  const {
    settings,
    setDefaultQuality,
    setDefaultContainer,
    setTheme,
    setNotifications,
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
      <Rows>
        <Row name="Save folder">
          <WithAction action={<ChangeFolderButton />}>
            <SaveFolderPath />
          </WithAction>
        </Row>
        <Row name="Default quality">
          <NativeSelect
            aria-label="Default quality"
            className="min-h-10"
            value={qualityValue(settings.defaultQuality)}
            onChange={({ target }) => {
              const picked = DEFAULT_QUALITIES.find(
                (choice) => qualityValue(choice) === target.value,
              )
              if (picked) void setDefaultQuality(picked)
            }}
          >
            {DEFAULT_QUALITIES.map((choice) => (
              <option key={qualityValue(choice)} value={qualityValue(choice)}>
                {qualityName(choice)}
              </option>
            ))}
          </NativeSelect>
          <p className="pt-1 text-muted-foreground">
            If a video does not have the chosen resolution, Grabmux uses the next lower one and
            tells you before the download starts. If it has no M4A sound, the original format is
            used.
          </p>
        </Row>
        <Row name="Default format">
          <RadioChoices
            label="Default format"
            choices={CONTAINER_CHOICES}
            chosen={settings.defaultContainer}
            onChange={(container) => void setDefaultContainer(container)}
          />
          <p className="text-muted-foreground">
            Used for Best quality and for a chosen resolution.
          </p>
        </Row>
        <Row name="Details in the file">
          <RadioChoices
            label="Details in the file"
            choices={ON_OR_OFF}
            chosen={settings.fileDetails}
            onChange={(isOn) => void setFileDetails(isOn)}
          />
          <p className="text-muted-foreground">{FILE_DETAILS_NOTE}</p>
        </Row>
        <Row name="Chapters in the file">
          <RadioChoices
            label="Chapters in the file"
            choices={ON_OR_OFF}
            chosen={settings.chapters}
            onChange={(isOn) => void setChapters(isOn)}
          />
          <p className="text-muted-foreground">{CHAPTERS_NOTE}</p>
        </Row>
        <Row name="Cover of sound files">
          <RadioChoices
            label="Cover of sound files"
            choices={SOUND_COVERS}
            chosen={settings.soundCover}
            onChange={(soundCover) => void setCover({ soundCover })}
          />
          <p className="text-muted-foreground">{COVER_NOTE}</p>
        </Row>
        <Row name="Cover of videos">
          <RadioChoices
            label="Cover of videos"
            choices={ON_OR_OFF}
            chosen={settings.videoCover}
            onChange={(videoCover) => void setCover({ videoCover })}
          />
        </Row>
        <Row name="Data use">
          <RadioChoices
            label="Data use"
            choices={DATA_USE}
            chosen={settings.onlyFreeConnection}
            onChange={(only) => void setOnlyFreeConnection(only)}
          />
          <p className="text-muted-foreground">
            With the second choice, downloads wait while Windows calls the connection metered, as it
            does with many phone hotspots. You can still allow a single video. Reading the details
            of a video always works.
          </p>
        </Row>
        <Row name="Theme">
          <RadioChoices
            label="Theme"
            choices={THEMES}
            chosen={settings.theme}
            onChange={(theme) => void setTheme(theme)}
          />
        </Row>
        <Row name="Copied links">
          <RadioChoices
            label="Copied links"
            choices={COPIED_LINKS}
            chosen={settings.copiedLinks}
            onChange={(copiedLinks) => void setCopiedLinks(copiedLinks)}
          />
          <p className="text-muted-foreground">
            When you go to Grabmux after copying a video link, the link is already filled in.
            Windows can also show a notification as soon as you copy one, while Grabmux is open.
            Anything else that you copied is ignored and never kept.
          </p>
        </Row>
        <Row name="Notifications">
          <RadioChoices
            label="Notifications"
            choices={ON_OR_OFF}
            chosen={settings.notifications}
            onChange={(notifications) => void setNotifications(notifications)}
          />
          <p className="text-muted-foreground">
            Windows tells you when a download or the queue ends while another window is in front.
          </p>
        </Row>
        <Row name="Download engine">
          <EngineVersions />
        </Row>
        <Row name={APP_NAME}>
          <AppVersion />
        </Row>
        <Row name="Help">
          <WithAction action={<HelpButton />}>
            <p>Guides, and what each message of Grabmux means.</p>
            <p className="text-muted-foreground">The help opens in your browser.</p>
          </WithAction>
        </Row>
        <Row name="Feedback">
          <WithAction action={<FeedbackButton />}>
            <p>Report a problem, suggest a change or say what worked.</p>
            <p className="text-muted-foreground">{reportWords.inSettings}</p>
          </WithAction>
        </Row>
        <SignInRows />
      </Rows>
      <div className="flex flex-wrap gap-x-4 border-t border-border pt-2">
        <Button variant="link" className="-ml-2" onClick={() => openPage('sites')}>
          Which sites work
        </Button>
        <Button variant="link" className="-ml-2" onClick={() => openPage('about')}>
          About and licences
        </Button>
      </div>
    </PageLayout>
  )
}

/** Only the sites with a sign-in that can be deleted. */
function SignInRows() {
  const [useSavedSessions] = useState(createSavedSessions)
  const { saved, failed, load, remove } = useSavedSessions()
  useEffect(() => void load(), [load])
  return saved.map((site) => (
    <Row key={site} name={`${SITES[site]} sign-in`}>
      <WithAction
        action={
          <Button aria-label={`Delete sign-in: ${SITES[site]}`} onClick={() => void remove(site)}>
            Delete sign-in
          </Button>
        }
      >
        <p>A sign-in is saved on this PC. It is encrypted and sent only to {SITES[site]}.</p>
      </WithAction>
      {failed === site && (
        <p role="alert" className="text-destructive">
          The sign-in could not be deleted. Close Grabmux, open it and try again.
        </p>
      )}
    </Row>
  ))
}
