import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { KeptLists } from '../components/kept-lists'
import { PlannedVideos } from '../components/planned'
import { TitleLine } from '../components/top-bar'
import { UnfinishedDownloads } from '../components/unfinished-downloads'
import { openExtra } from '../store/place-store'

const ExtraPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    <TitleLine title={title} onBack={() => openExtra(null)} />
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 28 }}>
      <View style={{ width: '100%', maxWidth: 640 }}>{children}</View>
    </ScrollView>
  </>
)

export const PlannedPage = () => (
  <ExtraPage title="Planned">
    <PlannedVideos />
  </ExtraPage>
)

export const UnfinishedPage = () => (
  <ExtraPage title="Unfinished downloads">
    <UnfinishedDownloads />
  </ExtraPage>
)

export const ListsPage = () => (
  <ExtraPage title="Lists you keep">
    <KeptLists />
  </ExtraPage>
)
