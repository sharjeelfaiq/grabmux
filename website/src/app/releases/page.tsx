import { Notes } from '@/components/notes'
import { Page } from '@/components/page'
import { Row, Rows, TextLink, TextPage } from '@/components/parts'
import { ALL_VERSIONS, android, dayText, pageMetadata, versions } from '@/lib/site'

const PAGE = {
  path: '/releases',
  title: 'What is new in Grabmux, version by version',
  description: `What is new in each published version of Grabmux for Windows 11${android ? ' and for Android' : ''}, newest first, with the day it came out and a link to it on GitHub.`,
}
export const metadata = pageMetadata(PAGE)

export default function ReleasesPage() {
  return (
    <Page {...PAGE}>
      <TextPage
        title="Release notes"
        intro={
          <p>
            What is new in each version, newest first. To get the newest one, go to{' '}
            <TextLink href="/download">Download</TextLink>.
          </p>
        }
      >
        <Rows>
          {versions.map(({ system, version, publishedAt, page, notes }) => (
            <Row
              key={page}
              id={system === 'Android' ? `android-${version}` : `v${version}`}
              name={android ? `${version} for ${system}` : `Version ${version}`}
            >
              <p className="text-muted-foreground">
                <time dateTime={publishedAt}>{dayText(publishedAt)}</time>
              </p>
              <Notes text={notes} />
              <p>
                <TextLink href={page}>Version {version} on GitHub</TextLink>
              </p>
            </Row>
          ))}
        </Rows>
        <p className="mt-8">
          Every version, with its source files, is on{' '}
          <TextLink href={ALL_VERSIONS}>the page of all versions on GitHub</TextLink>.
        </p>
      </TextPage>
    </Page>
  )
}
