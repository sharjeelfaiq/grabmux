import type { MetadataRoute } from 'next'
import { PROBLEMS } from '@/content/problems'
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
  const problems = PROBLEMS.map((kind) => `/help/${kind}`)
  return [...pages, ...problems].map((path) => ({ url: path === '/' ? ADDRESS : ADDRESS + path }))
}
