import type { ReactNode } from 'react'
import { DocsPage, placeName, SeeAlso } from '@/components/docs-page'
import { Mark } from '@/components/guide-parts'
import { OnThisPage } from '@/components/on-this-page'
import { TellUs } from '@/components/tell-us'
import type { Guide } from '@/content/guide'
import { pathOf, relatedOf, sectionsOf } from '@/content/guides'
import { placesOf } from '@/lib/place-name'
import { APP_NAME, dayText, MAKER } from '@/lib/site'

export const factsOfGuide = ({ id, title, description, name, written, changed }: Guide) => ({
  path: pathOf(id),
  title: title.includes(APP_NAME) ? title : `${title} | ${APP_NAME}`,
  description,
  heading: name,
  written,
  ...(changed && { changed }),
})

/** One guide. The quick start adds the list of all guides below it. */
export function GuidePage({ guide, children }: { guide: Guide; children?: ReactNode }) {
  const sections = sectionsOf(guide)
  const headings = sections.flatMap(({ heading }) => heading ?? [])
  const { written, changed } = guide
  return (
    <DocsPage {...factsOfGuide(guide)} headings={headings}>
      <article>
        <h1>
          {guide.name}
          <Mark of={guide.functions[0]} />
        </h1>
        <OnThisPage places={placesOf(headings)} isAtSide />
        <p className="lead">{guide.lead}</p>
        {sections.map(({ heading, content, needs }, place) => (
          <section key={heading ?? place}>
            {heading && (
              <h2 id={placeName(heading)}>
                {heading}
                {needs !== guide.functions[0] && <Mark of={needs} />}
              </h2>
            )}
            {content}
          </section>
        ))}
        {children}
        <SeeAlso pages={relatedOf(guide)} />
        <footer className="about-guide">
          <p>
            Published by <a href="/about">{MAKER.name}</a> on{' '}
            <time dateTime={written}>{dayText(written)}</time>.
            {changed && (
              <>
                {' '}
                Last changed on <time dateTime={changed}>{dayText(changed)}</time>.
              </>
            )}
          </p>
          <p>
            Is something missing or wrong here? <TellUs verb="Tell us" />
          </p>
        </footer>
      </article>
    </DocsPage>
  )
}
