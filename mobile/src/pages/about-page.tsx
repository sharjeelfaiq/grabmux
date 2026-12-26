import type { LicenceName } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { SITE_NAMES } from '@shared/sites'
import { createAbout } from '@shared/ui/about'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { PageLayout } from '../components/page-layout'
import { Row } from '../components/rows'
import { Button } from '../ui/button'
import { Lines } from '../ui/layout'
import { Logo } from '../ui/logo'
import { Alert, Text } from '../ui/text'

export function AboutPage() {
  const [useAbout] = useState(createAbout)
  const { about, problem, load, read, openWebsite } = useAbout()
  useEffect(() => void load(), [load])
  const link = (target: LicenceName | (() => Promise<void>), text: string) => (
    <Button
      variant="link"
      style={{ alignSelf: 'flex-start', marginLeft: -8 }}
      onPress={() => void (typeof target === 'string' ? read(target) : target())}
    >
      {text}
    </Button>
  )

  return (
    <PageLayout title="About and licences">
      {problem && <Alert>{problem}</Alert>}
      <Lines>
        {[
          <Row key="app" name={APP_NAME} control={<Logo size={40} />}>
            <Text>Free software under the GNU General Public License, version 3 or later.</Text>
            {link('grabmux', 'Read the licence')}
            {link(openWebsite, 'Open the website')}
          </Row>,
          <Row key="programs" name="Included programs">
            {about?.programs.map(({ name, title, version, licence }) => (
              <View key={name}>
                <Text>
                  {title} {version}
                </Text>
                <Text tone="muted">{licence}</Text>
                {link(name, `Read the ${title} licence`)}
              </View>
            ))}
            <Text>The source code of these programs is published with each Grabmux release.</Text>
          </Row>,
          <Row key="other" name="Other software">
            <Text>Grabmux is built with React Native and Expo, and with npm packages.</Text>
            {link('packages', 'Read the package notices')}
          </Row>,
          <Row key="permission" name="Permission">
            <Text>Download only videos you own or have permission to save.</Text>
          </Row>,
          <Row key="independence" name="Independence">
            <Text>
              Grabmux is not made, approved or sponsored by the sites that it works with (
              {SITE_NAMES}) or by the companies behind them.
            </Text>
          </Row>,
        ]}
      </Lines>
    </PageLayout>
  )
}
