import Svg, { Path, Rect } from 'react-native-svg'

/** The same drawing as docs/design/logo.svg. */
export const Logo = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32">
    <Rect width={32} height={32} rx={4} fill="#1d211f" />
    <Path d="M9 6v6l7 6 7-6V6M16 18v8" fill="none" stroke="#ffc629" strokeWidth={4} />
  </Svg>
)
