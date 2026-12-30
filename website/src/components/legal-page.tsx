import { Children, cloneElement, isValidElement, type ComponentProps, type ReactNode } from 'react'
import { OnThisPage } from '@/components/on-this-page'
import { Page } from '@/components/page'
import { Row, Rows, TextPage } from '@/components/parts'
import { VisitsRow } from '@/components/visits-row'
import { placeName } from '@/lib/place-name'
import { dayText, LEGAL_CHANGED, type PageFacts } from '@/lib/site'

interface LegalPageProps {
  page: PageFacts
  title: string
  intro: string
  /** Only rows, so that each can get a place in the address. */
  children: ReactNode
}

/** The rows, each with a place that a link can lead to. */
const withPlaces = (children: ReactNode) =>
  Children.toArray(children).flatMap((child) => {
    // What is left of a row that is not shown.
    if (child === '') return []
    if (!isValidElement(child)) throw new Error('A legal page has something that is not a row')
    const row = child.type === VisitsRow ? VisitsRow() : child
    const { id, name } = row.props as ComponentProps<typeof Row>
    const place = { id: id ?? placeName(name), name }
    return { ...place, row: cloneElement(row, { key: child.key, ...place }) }
  })

export function LegalPage({ page, title, intro, children }: LegalPageProps) {
  const rows = withPlaces(children)
  // Terms and licences do not need the list.
  const isLong = page.path === '/privacy'
  return (
    <Page {...page} changed={LEGAL_CHANGED}>
      <TextPage
        title={title}
        intro={
          <>
            {isLong && <OnThisPage places={rows} />}
            <p>{intro}</p>
          </>
        }
      >
        <Rows>{rows.map(({ row }) => row)}</Rows>
        <p className="mt-6 text-muted-foreground">
          Last changed on <time dateTime={LEGAL_CHANGED}>{dayText(LEGAL_CHANGED)}</time>.
        </p>
      </TextPage>
    </Page>
  )
}
