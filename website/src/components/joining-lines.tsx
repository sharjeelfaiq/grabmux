/** The two lines of the logo and of the app's progress: picture and sound become one file. */
export function JoiningLines() {
  const lines = [
    'M1 40H560C640 40 640 92 720 92',
    'M1 144H560C640 144 640 92 720 92',
    'M720 92H1079',
  ]
  const ends = ['M1 28v24', 'M1 132v24', 'M1079 80v24']
  return (
    <div aria-hidden className="relative mx-auto max-w-[1080px]">
      <svg viewBox="0 0 1080 160" fill="none" className="block w-full">
        {[
          ['stroke-foreground', 24],
          ['stroke-signal', 20],
        ].map(([stroke, width]) =>
          lines.map((line) => (
            <path key={`${stroke}${line}`} d={line} className={`${stroke}`} strokeWidth={width} />
          )),
        )}
        {ends.map((end) => (
          <path key={end} d={end} strokeWidth={2} className="stroke-foreground" />
        ))}
      </svg>
      <span className="absolute bottom-[86%] left-0 leading-none font-semibold">Video</span>
      <span className="absolute bottom-[21%] left-0 leading-none font-semibold">Audio</span>
      <span className="absolute right-0 bottom-[53%] leading-none font-semibold">One file</span>
    </div>
  )
}
