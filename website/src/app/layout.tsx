import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { ADDRESS } from '@/lib/site'
import './app.css'

/**
 * The typeface of both apps, from their own file. All words of the website are in Latin letters. Each page
 * asks for it first of all. If it still comes too late, that page keeps the letters it began with, because lines
 * would break in other places and the text would jump (GM-645). The next page has it then. The start page is
 * another case, see page.tsx and static-only.ts.
 */
const letters = localFont({
  src: '../../../shared/fonts/google-sans-latin.woff2',
  weight: '400 700',
  variable: '--font-letters',
  display: 'optional',
  // app.css has a better one, with a bold face of its own.
  adjustFontFallback: false,
})

export const metadata: Metadata = {
  metadataBase: new URL(ADDRESS),
  // Test versions of the website stay out of search engines.
  ...(process.env.VERCEL_ENV === 'preview' && { robots: { index: false, follow: false } }),
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0e100f' },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={letters.variable}>
      <body>{children}</body>
    </html>
  )
}
