import type { LicenceName } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { SITE_NAMES } from '@shared/facts/sites/sites'
import { createAbout } from '@shared/ui/app/about'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { PageLayout } from '../features/app/page-layout'
import { Group, RowBox } from '../ui/rows/group'
import { LineButton } from '../ui/rows/line-button'
import { Logo } from '../features/app/logo'
import { Alert, Text } from '../ui/text'

export function AboutPage() {
  const [useAbout] = useState(createAbout)
  const { about, problem, load, read, openWebsite } = useAbout()
  useEffect(() => void load(), [load])
  const link = (target: LicenceName | (() => Promise<void>), text: string) => (
    <LineButton
      name={text}
      onPress={() => void (typeof target === 'string' ? read(target) : target())}
    />
  )

  return (
    <PageLayout title="About and licences">
      {problem && <Alert>{problem}</Alert>}
      <Group title={APP_NAME}>
        <RowBox>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Text style={{ flex: 1 }}>
              Free software under the GNU General Public License, version 3 or later.
            </Text>
            <Logo size={40} />
          </View>
        </RowBox>
        {link('grabmux', 'Read the licence')}
        {link(openWebsite, 'Open the website')}
      </Group>
      <Group title="Included programs">
        {about?.programs.map(({ name, title, version, licence }) => (
          <LineButton
            key={name}
            name={`${title} ${version}`}
            value={licence}
            label={`Read the ${title} licence: ${version}, ${licence}`}
            onPress={() => void read(name)}
          />
        ))}
        <RowBox>
          <Text>The source code of these programs is published with each Grabmux release.</Text>
        </RowBox>
      </Group>
      <Group title="Other software">
        <RowBox>
          <Text>Grabmux is built with React Native and Expo, and with npm packages.</Text>
        </RowBox>
        {link('packages', 'Read the package notices')}
      </Group>
      <Group title="Permission">
        <RowBox>
          <Text>Download only videos you own or have permission to save.</Text>
        </RowBox>
      </Group>
      <Group title="Independence">
        <RowBox>
          <Text>
            Grabmux is not made, approved or sponsored by the sites that it works with ({SITE_NAMES}
            ) or by the companies behind them.
          </Text>
        </RowBox>
      </Group>
    </PageLayout>
  )
}
