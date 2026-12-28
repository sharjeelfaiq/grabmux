import { View } from 'react-native'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { Button } from '../../ui/button'
import { RADIUS, useRaised } from '../../ui/colours'
import { Waiting } from '../../ui/progress/waiting'
import { QuietWords } from '../../ui/quiet'
import { RowBox } from '../../ui/rows/group'
import { Status } from '../../ui/text'
import { BackToResults, closePanel, Footer } from '../video/panel-parts'

/** While the first videos of a list are read. Everything has the place that it keeps when they come. */
export const ReadingList = ({ title, reading }: { title: string; reading: string }) => (
  <Sheet
    label={title}
    onClose={closePanel}
    isWaiting
    footer={
      <Footer>
        <Button variant="default" isLarge disabled>
          Download
        </Button>
      </Footer>
    }
  >
    <SheetTitle title={title} onClose={closePanel} />
    <Waiting>
      <Status tone="muted">{reading}</Status>
    </Waiting>
    <BackToResults />
    <QuietVideos />
  </Sheet>
)

/** So wide are the two lines of a title. More videos than these are seldom in view. */
const TITLES = ['80%', '55%', '70%', '40%', '65%', '75%', '50%'] as const

/** Where the quality, the buttons for ticks and the videos will be. */
function QuietVideos() {
  const raised = useRaised()
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ gap: 12 }}>
      <RowBox>
        <View>
          <QuietWords width={62} />
          <QuietWords width={140} isSmall />
        </View>
      </RowBox>
      <View style={{ flexDirection: 'row', gap: 8, marginVertical: 4 }}>
        {[50, 64].map((width) => (
          <View
            key={width}
            style={{ width, height: 40, borderRadius: 20, backgroundColor: raised }}
          />
        ))}
      </View>
      {TITLES.map((width) => (
        <View
          key={width}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}
        >
          <View
            style={{ width: 24, height: 24, borderRadius: RADIUS.inner, backgroundColor: raised }}
          />
          <View
            style={{
              ...{ width: 104, aspectRatio: 16 / 9 },
              ...{ borderRadius: RADIUS.small, backgroundColor: raised },
            }}
          />
          <View style={{ flex: 1 }}>
            <QuietWords width="100%" />
            <QuietWords width={width} />
          </View>
        </View>
      ))}
    </View>
  )
}
