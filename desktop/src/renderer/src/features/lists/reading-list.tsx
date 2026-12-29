import { BackToResults, closePanel, Footer } from '@/features/video/panel-parts'
import { Block, ROW } from '@/ui/rows/block'
import { Button } from '@/ui/button'
import { Panel } from '@/ui/panel'
import { Quiet, WaitingLine } from '@/ui/progress'

/** While the first videos of a list are read. Everything has the place that it keeps when they come. */
export const ReadingList = ({ title, reading }: { title: string; reading: string }) => (
  <Panel
    title={title}
    note={<p role="status">{reading}</p>}
    onClose={closePanel}
    footer={
      <Footer>
        <Button variant="default" size="large" disabled>
          Download
        </Button>
      </Footer>
    }
  >
    <WaitingLine className="-mb-3" />
    <BackToResults />
    <QuietVideos />
  </Panel>
)

/** So wide are the titles. More videos than these are seldom in view. */
const TITLES = ['80%', '55%', '70%', '90%', '65%', '75%', '50%', '85%'] as const

/** Where the way to follow the list, the quality, the buttons for ticks and the videos will be. */
const QuietVideos = () => (
  <div aria-hidden className="flex min-h-0 flex-1 flex-col gap-4 overflow-clip">
    <div className="flex h-21 shrink-0 flex-col justify-around">
      <Quiet width="90%" />
      <Quiet width={126} />
    </div>
    <Block className="shrink-0">
      <div className={`on-row flex min-h-12 items-center justify-between gap-6 px-4 ${ROW}`}>
        <Quiet width={62} />
        <Quiet width={140} />
      </div>
    </Block>
    <div className="flex h-11 shrink-0 items-center gap-6 px-1">
      <Quiet width={24} />
      <Quiet width={40} />
    </div>
    <Block>
      {TITLES.map((width) => (
        <div key={width} className={`on-row flex h-20 shrink-0 items-center gap-3 px-4 ${ROW}`}>
          <span className="size-5 shrink-0 rounded-xs bg-muted" />
          <span className="aspect-video w-28 shrink-0 rounded-sm bg-muted" />
          <span className="min-w-0 flex-1">
            <Quiet width={width} />
          </span>
        </div>
      ))}
    </Block>
  </div>
)
