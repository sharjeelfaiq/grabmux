import Svg, { Path, Rect } from 'react-native-svg'

/** The same drawing as docs/design/logo.svg. */
export const Logo = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32">
    <Rect width={32} height={32} rx={8} fill="#ffc629" />
    <Path d="M9 6v6l7 6 7-6V6M16 18v8" fill="none" stroke="#121512" strokeWidth={4} />
  </Svg>
)

/** Picture and sound become one file, as in the logo. It fills the empty start page. */
export const LargeLines = ({ width }: { width: number }) => (
  <Svg
    width={width}
    height="100%"
    viewBox="58 0 284 420"
    preserveAspectRatio="xMinYMax slice"
    style={{ position: 'absolute', bottom: 0 }}
  >
    <Path
      d="M88 -900v1010l112 96 112-96V-900M200 180v240"
      fill="none"
      stroke="#ffc629"
      strokeWidth={60}
    />
  </Svg>
)
