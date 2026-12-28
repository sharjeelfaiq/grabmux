import { FOLLOWING } from '@shared/ui/lists/follow-texts'
import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { KeptLists } from '../features/lists/kept-lists'
import { PlannedVideos } from '../features/live/planned'
import { TitleLine } from '../features/app/top-bar'
import { UnfinishedDownloads } from '../features/downloads/unfinished-downloads'
import { openExtra } from '../features/app/place-store'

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
  <ExtraPage title={FOLLOWING}>
    <KeptLists />
  </ExtraPage>
)
