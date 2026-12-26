/** The two lines of the logo at the top of a page. They run into the picture of the app below. */
export function LinesFromAbove({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 234 300" aria-hidden className={className}>
      <path
        d="M26 0V96L117 174L208 96V0M117 160V300"
        fill="none"
        className="stroke-primary"
        strokeWidth="52"
      />
    </svg>
  )
}

/** The same lines with a stem that fills its place, down to the picture below it. */
export function LinesInto({ className }: { className?: string }) {
  return (
    <div aria-hidden className={className}>
      <svg width="234" height="100%" className="block">
        <path
          d="M26 0V96L117 174L208 96V0M117 160V2000"
          fill="none"
          className="stroke-primary"
          strokeWidth="52"
        />
      </svg>
    </div>
  )
}

/** Picture and sound become one file, with the lines of the logo. */
export function JoiningLines() {
  return (
    <div aria-hidden className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 md:gap-x-6">
      <div className="flex h-full flex-col justify-between py-[3%] leading-none font-bold md:text-[22px]">
        <span>Video</span>
        <span>Audio</span>
      </div>
      <svg viewBox="0 0 800 200" fill="none" className="block w-full">
        <path
          d="M0 26H420L520 100L420 174H0M500 100H800"
          className="stroke-primary"
          strokeWidth="52"
        />
      </svg>
      <span className="leading-none font-bold md:text-[22px]">One file</span>
    </div>
  )
}
