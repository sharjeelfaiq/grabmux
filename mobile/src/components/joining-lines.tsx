import type { DownloadStep } from '@shared/api'
import { joiningSteps, stepName, type JoiningLinesProps } from '@shared/ui/progress-text'
import { useState } from 'react'
import { View, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useColours } from '../ui/colours'
import { Text } from '../ui/text'

const LINE = 20
const TOP = 24

/** As in the logo: the picture and the sound arrive apart and become one file. */
export function JoiningLines(props: JoiningLinesProps) {
  const [width, setWidth] = useState(0)
  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {width > 0 && <Drawing {...props} width={width} />}
    </View>
  )
}

/** The length of a curve that goes from (0, 0) to (x, y) and is level at both ends. */
function curveLength(x: number, y: number): number {
  let length = 0
  let [beforeX, beforeY] = [0, 0]
  for (let i = 1; i <= 40; i++) {
    const t = i / 40
    const across = 3 * (1 - t) * t * x * 0.5 + t ** 3 * x + 3 * (1 - t) ** 2 * t * x * 0.5
    const down = (3 * (1 - t) * t ** 2 + t ** 3) * y
    length += Math.hypot(across - beforeX, down - beforeY)
    ;[beforeX, beforeY] = [across, down]
  }
  return length
}

function Drawing(props: JoiningLinesProps & { width: number }) {
  const { isSoundOnly, hasSubtitles, width } = props
  const colours = useColours()
  const [left, right] = [1, width - 1]
  const [first, second] = [TOP + LINE / 2, TOP + LINE / 2 + 62]
  const joined = isSoundOnly ? first : (first + second) / 2
  const height = (isSoundOnly ? first : second) + LINE / 2 + 1
  // On a narrow phone the names of the last steps need more of the width.
  const joint = width * (hasSubtitles ? 0.42 : isSoundOnly ? 0.55 : 0.5)
  const bend = Math.min(60, joint * 0.4)
  const curve = (y: number) =>
    `M${left} ${y}H${joint - bend}C${joint - bend / 2} ${y} ${joint - bend / 2} ${joined} ${joint} ${joined}`
  const curved = joint - bend - left + curveLength(bend, (second - first) / 2)
  const lines: { step: DownloadStep; y: number; path: string; length: number }[] = isSoundOnly
    ? [{ step: 'audio', y: first, path: `M${left} ${first}H${joint}`, length: joint - left }]
    : [
        { step: 'video', y: first, path: curve(first), length: curved },
        { step: 'audio', y: second, path: curve(second), length: curved },
      ]
  const last = `M${joint} ${joined}H${right}`
  const { current, lastSteps, filled, lastFilled } = joiningSteps(props)
  const fills = [
    ...lines.map(({ step, path, length }) => ({ path, length, percent: filled(step) })),
    // These steps are short and tell no percentage, so the line only reaches their name.
    {
      path: last,
      length: right - joint,
      percent: lastFilled,
    },
  ]
  const label = (step: DownloadStep, y: number, style: ViewStyle) => (
    <View key={step} style={[{ position: 'absolute', top: y - LINE / 2 - 21 }, style]}>
      <Text
        size="small"
        isBold={step === current}
        tone={step === current ? 'normal' : 'muted'}
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        accessibilityLabel={step === current ? `${stepName(step)}, now` : stepName(step)}
      >
        {stepName(step)}
      </Text>
    </View>
  )
  const paths = [...lines.map(({ path }) => path), last]

  return (
    <View style={{ height }}>
      <Svg width={width} height={height}>
        {[colours.foreground, colours.card].map((stroke, inner) =>
          paths.map((path) => (
            <Path
              key={path + stroke}
              d={path}
              fill="none"
              stroke={stroke}
              strokeWidth={inner ? LINE - 4 : LINE}
            />
          )),
        )}
        {fills
          .filter(({ percent }) => percent > 0)
          .map(({ path, length, percent }) => (
            <Path
              key={path}
              d={path}
              fill="none"
              stroke={colours.signal}
              strokeWidth={LINE - 4}
              strokeDasharray={[(length * percent) / 100, length * 2]}
            />
          ))}
        {[...lines.map(({ y }) => [left, y]), [right, joined]].map(([x = 0, y = 0]) => (
          <Path
            key={`${x} ${y}`}
            d={`M${x} ${y - LINE / 2}v${LINE}`}
            stroke={colours.foreground}
            strokeWidth={2}
          />
        ))}
      </Svg>
      {lines.map(({ step, y }) => label(step, y, { left: 0 }))}
      {lastSteps.map((step, index) => {
        if (index === lastSteps.length - 1) return label(step, joined, { right: 0 })
        if (index === 0) return label(step, joined, { left: joint + 2 })
        const middle = (joint + right) / 2
        return label(step, joined, { left: middle - 60, width: 120, alignItems: 'center' })
      })}
    </View>
  )
}
