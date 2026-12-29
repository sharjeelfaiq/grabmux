import { View } from 'react-native'
import type { BarPlace } from '../../features/app/place-store'
import { useColours } from '../../ui/colours'
import { Fade } from '../../ui/fade'
import { RAIL_WIDTH, useRoom, useWindowShape } from '../../ui/room'
import { BAR, GAP, Lines, LOW_BAR, useBarRoom } from './lines'
import { ABOVE, PasteButton, Tabs } from './tabs'

/** What lies above the end of a part: the bar, and the lines above it. Beside a rail there are only such lines. */
export function BottomBar({ place }: { place: BarPlace }) {
  const colours = useColours()
  const { width } = useRoom()
  const isNarrow = width < 380
  const { isLow, hasRail } = useWindowShape()
  const { height, edge } = isLow ? LOW_BAR : BAR
  const barRoom = useBarRoom()
  return (
    <>
      {!hasRail && <Fade height={barRoom} solidAt="40%" />}
      <View
        pointerEvents="box-none"
        style={{
          ...{ position: 'absolute', left: 0, right: 0, bottom: edge },
          ...{ alignItems: 'center', paddingHorizontal: width < 340 ? 6 : isNarrow ? 12 : 16 },
        }}
      >
        <View pointerEvents="box-none" style={{ width: '100%', maxWidth: 560, gap: GAP }}>
          <Lines place={place} />
          {!hasRail && (
            <View style={{ flexDirection: 'row', height, gap: GAP }}>
              <View
                testID="bar"
                accessibilityRole="tablist"
                style={{
                  ...{ flex: 1, flexDirection: 'row' },
                  ...(!isLow && { paddingHorizontal: isNarrow ? 4 : 8 }),
                  ...{ borderRadius: height / 2, backgroundColor: colours.ground, ...ABOVE },
                }}
              >
                <Tabs place={place} shape={isLow ? 'low' : 'bar'} />
              </View>
              <PasteButton shape={isLow ? 'low' : 'bar'} />
            </View>
          )}
        </View>
      </View>
    </>
  )
}

/** The same at the left edge of a wide window, where it takes no height. */
export const Rail = ({ place }: { place: BarPlace }) => (
  <View testID="rail" style={{ width: RAIL_WIDTH, alignItems: 'center', paddingTop: 12, gap: 28 }}>
    <PasteButton shape="rail" />
    <View accessibilityRole="tablist" collapsable={false} style={{ width: '100%', gap: 8 }}>
      <Tabs place={place} shape="rail" />
    </View>
  </View>
)
