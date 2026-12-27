import type { ReactNode } from 'react'
import { Page } from '@/components/page'
import { Rows, TextPage } from '@/components/parts'
import { dayText, LEGAL_CHANGED, type PageFacts } from '@/lib/site'

interface LegalPageProps {
  page: PageFacts
  title: string
  intro: string
  children: ReactNode
}

export function LegalPage({ page, title, intro, children }: LegalPageProps) {
  return (
    <Page {...page} changed={LEGAL_CHANGED}>
      <TextPage title={title} intro={<p>{intro}</p>}>
        <Rows>{children}</Rows>
        <p className="mt-6 text-muted-foreground">
          Last changed on <time dateTime={LEGAL_CHANGED}>{dayText(LEGAL_CHANGED)}</time>.
        </p>
      </TextPage>
    </Page>
  )
}
