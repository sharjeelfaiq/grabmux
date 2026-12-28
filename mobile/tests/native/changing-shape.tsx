import Svg, { Polygon } from 'react-native-svg'
import type { ChangingShapeProps } from '../../modules/grabmux-engine/changing-shape'

/** Shows the first shape, and tells the tests whether it would move. */
export function ChangingShape({ shapes, colour, isStill, style }: ChangingShapeProps) {
  const [first = []] = shapes
  const points = first.map((far, at) => {
    const turn = (at * 2 * Math.PI) / first.length
    return `${far * Math.sin(turn)},${-far * Math.cos(turn)}`
  })
  return (
    <Svg testID={isStill ? 'still' : 'moves'} viewBox="-1 -1 2 2" style={style}>
      <Polygon points={points.join(' ')} fill={colour} />
    </Svg>
  )
}
