import type { MetadataRoute } from 'next'
import { FAILURES } from '@app/failures'
import { ADDRESS } from '@/lib/site'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    '/',
    '/download',
    '/help',
    '/releases',
    '/sites',
    '/reliability',
    '/privacy',
    '/terms',
    '/licences',
  ]
  const problems = Object.keys(FAILURES).map((kind) => `/help/${kind}`)
  return [...pages, ...problems].map((path) => ({ url: path === '/' ? ADDRESS : ADDRESS + path }))
}
