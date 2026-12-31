import type { ReactNode } from 'react'
import { View, type ViewStyle } from 'react-native'
import type { BarPlace } from '../../features/app/place-store'
import { useColours } from '../../ui/colours'
import { RAIL_WIDTH, useRoom, useWindowShape } from '../../ui/room'
import { BAR_HEIGHT, GAP, Lines, LOW_BAR_HEIGHT } from './lines'
import { PasteButton, Tabs } from './tabs'

/** The thin line at its top. */
const LINE = 1

/** The end of a part: the bar, and the lines that lie above it on the page. Beside a rail there are only such lines. */
export function BottomBar({ place }: { place: BarPlace }) {
  const { width } = useRoom()
  const { isLow, hasRail } = useWindowShape()
  return (
    <View>
      <View
        pointerEvents="box-none"
        style={{
          ...{ position: 'absolute', left: 0, right: 0, bottom: '100%', paddingBottom: GAP },
          ...{ alignItems: 'center', paddingHorizontal: width < 340 ? 6 : width < 380 ? 12 : 16 },
        }}
      >
        <View pointerEvents="box-none" style={{ width: '100%', maxWidth: 560, gap: GAP }}>
          <Lines place={place} />
        </View>
      </View>
      {!hasRail && (
        <BarGround>
          <View
            testID="bar"
            accessibilityRole="tablist"
            style={{
              ...{ flexDirection: 'row', height: isLow ? LOW_BAR_HEIGHT : BAR_HEIGHT },
              ...{ width: '100%', maxWidth: 600, alignSelf: 'center' },
            }}
          >
            <Tabs place={place} shape={isLow ? 'low' : 'bar'} />
          </View>
        </BarGround>
      )}
    </View>
  )
}

/** One ground from edge to edge, with a thin line between it and the page. */
function BarGround({ style, children }: { style?: ViewStyle; children?: ReactNode }) {
  const { ground, border } = useColours()
  return (
    <View
      testID="bar-ground"
      pointerEvents="box-none"
      style={{ backgroundColor: ground, borderTopWidth: LINE, borderTopColor: border, ...style }}
    >
      {children}
    </View>
  )
}

/** The same below Android's own line or buttons, and beside a camera at the edge, where no page reaches. */
export function BehindBar({ below }: { below: number }) {
  const { isLow, hasRail } = useWindowShape()
  if (hasRail) return null
  const height = (isLow ? LOW_BAR_HEIGHT : BAR_HEIGHT) + LINE + below
  return <BarGround style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height }} />
}

/** The same parts at the left edge of a wide window, where they take no height. */
export const Rail = ({ place }: { place: BarPlace }) => (
  <View testID="rail" style={{ width: RAIL_WIDTH, alignItems: 'center', paddingTop: 12, gap: 28 }}>
    <PasteButton shape="rail" />
    <View accessibilityRole="tablist" collapsable={false} style={{ width: '100%', gap: 8 }}>
      <Tabs place={place} shape="rail" />
    </View>
  </View>
)
