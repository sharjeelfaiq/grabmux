import { PageLayout } from '@/components/page-layout'
import { Row, Rows } from '@/components/rows'
import { useAppStore } from '@/store/app-store'

export function SettingsPage() {
  const settings = useAppStore((state) => state.settings)
  return (
    <PageLayout title="Settings">
      <Rows>
        <Row name="Save folder">
          <p>{settings?.saveFolder}</p>
        </Row>
      </Rows>
    </PageLayout>
  )
}
