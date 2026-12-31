import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { ADDRESS } from '@/lib/site'
import './app.css'

/**
 * The typeface of both apps, from their own file. All words of the website are in Latin letters. It does
 * not hold up the first view: asked for first of all, it made the start page 0.4 seconds slower on a slow
 * phone (GM-522). Until it is there, Arial or Roboto stand in its place, made as wide as it.
 */
const letters = localFont({
  src: '../../../shared/fonts/google-sans-latin.woff2',
  weight: '400 700',
  variable: '--font-letters',
  preload: false,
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
