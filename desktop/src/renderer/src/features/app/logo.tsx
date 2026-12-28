/** The same drawing as docs/design/logo.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="8" fill="#ffc629" />
      <path d="M9 6v6l7 6 7-6V6M16 18v8" fill="none" stroke="#121512" strokeWidth="4" />
    </svg>
  )
}

/** Picture and sound become one file, as in the logo. It fills the empty start page. */
export function LargeLines({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 760"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden
      className={className}
    >
      <path
        d="M42 0v258l158 136 158-136V0M200 394v366"
        fill="none"
        stroke="#ffc629"
        strokeWidth="84"
      />
    </svg>
  )
}
