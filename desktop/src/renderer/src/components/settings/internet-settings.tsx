import { Row, Rows } from '@/components/rows'
import { Switch } from '@/components/ui/switch'
import { useAppStore } from '@shared/ui/app-store'

export function InternetSettings() {
  const { settings, setOnlyFreeConnection } = useAppStore()
  if (!settings) return null
  return (
    <Rows>
      <Row
        name="Only without a data limit"
        note="Downloads wait while Windows calls the connection metered, as it does with many phone hotspots. You can still allow a single video. Reading the details of a video always works."
        control={
          <Switch
            label="Only without a data limit"
            isOn={settings.onlyFreeConnection}
            onChange={(only) => void setOnlyFreeConnection(only)}
          />
        }
      />
    </Rows>
  )
}
