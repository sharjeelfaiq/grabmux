/** docs/design/logo.svg, drawn in the page so that it appears with the text. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="4" fill="#1d211f" />
      <path d="M9 6v6l7 6 7-6V6M16 18v8" fill="none" stroke="#ffc629" strokeWidth="4" />
    </svg>
  )
}
