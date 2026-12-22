import type { QualityChoice } from '@shared/quality'
import { EngineVersions } from '@/components/engine-versions'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows } from '@/components/rows'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { NativeSelect } from '@/components/ui/native-select'
import { useAppStore } from '@/store/app-store'

const RESOLUTIONS = [2160, 1440, 1080, 720, 480, 360]
const DEFAULT_QUALITIES: { value: string; label: string; choice: QualityChoice }[] = [
  { value: 'best', label: 'Best quality', choice: { kind: 'best' } },
  ...RESOLUTIONS.map((resolution) => ({
    value: `${resolution}`,
    label: `${resolution}p`,
    choice: { kind: 'resolution' as const, resolution },
  })),
  { value: 'compatible', label: 'Plays anywhere (MP4)', choice: { kind: 'compatible' } },
  { value: 'audio', label: 'Audio only', choice: { kind: 'audio' } },
]
const valueOf = (choice: QualityChoice) =>
  choice.kind === 'resolution' ? `${choice.resolution}` : choice.kind

export function SettingsPage() {
  const { settings, setDefaultQuality } = useAppStore()
  if (!settings) return <PageLayout title="Settings">{null}</PageLayout>
  return (
    <PageLayout title="Settings">
      <Rows>
        <Row name="Save folder">
          <SaveFolderPath />
          <div className="pt-2">
            <ChangeFolderButton />
          </div>
        </Row>
        <Row name="Default quality">
          <NativeSelect
            aria-label="Default quality"
            className="min-h-10"
            value={valueOf(settings.defaultQuality)}
            onChange={({ target }) => {
              const picked = DEFAULT_QUALITIES.find(({ value }) => value === target.value)
              if (picked) void setDefaultQuality(picked.choice)
            }}
          >
            {DEFAULT_QUALITIES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <p className="pt-1 text-muted-foreground">
            If a video does not have the chosen resolution, Grabmux uses the next lower one and
            tells you before the download starts.
          </p>
        </Row>
        <Row name="Download engine">
          <EngineVersions />
        </Row>
      </Rows>
    </PageLayout>
  )
}
