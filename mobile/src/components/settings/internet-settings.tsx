import { useAppStore } from '@shared/ui/app-store'
import { Lines } from '../../ui/layout'
import { Switch } from '../../ui/switch'
import { Row } from '../rows'

const NOTE =
  "Downloads then wait while you use mobile data, or a Wi-Fi that costs data, such as another phone's hotspot. You can still allow a single video. Reading the details of a video always works."

export function InternetSettings() {
  const { settings, setOnlyFreeConnection } = useAppStore()
  if (!settings) return null
  return (
    <Lines>
      {[
        <Row
          key="wifi"
          name="Download only on Wi-Fi"
          note={NOTE}
          control={
            <Switch
              label="Download only on Wi-Fi"
              isOn={settings.onlyFreeConnection}
              onChange={(only) => void setOnlyFreeConnection(only)}
            />
          }
        />,
      ]}
    </Lines>
  )
}
