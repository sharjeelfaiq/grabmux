import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { ADDRESS } from '@/lib/site'
import './app.css'

const figtree = localFont({
  src: '../../fonts/figtree-latin-wght-normal.woff2',
  weight: '300 900',
  variable: '--font-figtree',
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
    <html lang="en" className={figtree.variable}>
      <body>{children}</body>
    </html>
  )
}
