import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { ADDRESS } from '@/lib/site'
import './app.css'

const selawik = localFont({
  src: [
    { path: '../../fonts/selawik-latin-400-normal.woff2', weight: '400' },
    { path: '../../fonts/selawik-latin-600-normal.woff2', weight: '600' },
  ],
  variable: '--font-selawik',
})
const dinish = localFont({
  src: '../../fonts/dinish-latin-600-normal.woff2',
  weight: '600',
  variable: '--font-dinish',
})

export const metadata: Metadata = {
  metadataBase: new URL(ADDRESS),
  // Test versions of the website stay out of search engines.
  ...(process.env.VERCEL_ENV === 'preview' && { robots: { index: false, follow: false } }),
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eef0ea' },
    { media: '(prefers-color-scheme: dark)', color: '#101312' },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${selawik.variable} ${dinish.variable}`}>
      <body>{children}</body>
    </html>
  )
}
