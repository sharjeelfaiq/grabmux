import { APP_NAME } from '@shared/app-info'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows } from '@/components/rows'

export function AboutPage() {
  return (
    <PageLayout title="About">
      <Rows>
        <Row name={APP_NAME}>
          <p>Free software under the GNU General Public License, version 3 or later.</p>
        </Row>
        <Row name="Permission">
          <p>Download only videos you own or have permission to save.</p>
        </Row>
        <Row name="Independence">
          <p>Grabmux is not made, approved or sponsored by YouTube or Google.</p>
        </Row>
      </Rows>
    </PageLayout>
  )
}
