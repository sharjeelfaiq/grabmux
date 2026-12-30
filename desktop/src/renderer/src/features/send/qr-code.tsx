import { useMemo } from 'react'
import { encode } from 'uqr'

/** Always black on white, also in the dark look, because many cameras read nothing else. */
export function QrCode({ text, className = '' }: { text: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(text, { border: 3, ecc: 'M' })
    const path = data
      .flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : [])))
      .join('')
    return { size, path }
  }, [text])
  return (
    <svg
      role="img"
      data-code={text}
      aria-label="Code for the camera of your phone"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={`w-full rounded-lg ${className}`}
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  )
}
