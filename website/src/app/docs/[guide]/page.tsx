import type { Metadata } from 'next'
import { GuidePage, factsOfGuide } from '@/components/guide-page'
import { guides } from '@/content/guides'
import { pageMetadata } from '@/lib/site'

interface Props {
  params: Promise<{ guide: string }>
}

export const dynamicParams = false
export const generateStaticParams = () =>
  guides.filter(({ id }) => id !== '').map(({ id }) => ({ guide: id }))

const find = async ({ params }: Props) => {
  const { guide } = await params
  return guides.find(({ id }) => id === guide)!
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return pageMetadata(factsOfGuide(await find(props)))
}

export default async function GuideRoute(props: Props) {
  return <GuidePage guide={await find(props)} />
}
