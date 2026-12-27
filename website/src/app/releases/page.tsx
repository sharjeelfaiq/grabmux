import { Fragment } from 'react'
import { Notes } from '@/components/notes'
import { Page } from '@/components/page'
import { Row, Rows, TextLink, TextPage } from '@/components/parts'
import { guidesOfVersion } from '@/content/guides'
import { ALL_VERSIONS, dayText, pageMetadata, versions } from '@/lib/site'

const PAGE = {
  path: '/releases',
  title: 'What is new in Grabmux, version by version',
  description:
    'What is new in each published version of Grabmux for Windows 11 and for Android, newest first, with the day it came out and a link to it on GitHub.',
}
export const metadata = pageMetadata(PAGE)

/** What a version brought, with the guide for each part. The oldest one here has no list: all of it was new. */
function Guides({ system, version }: { system: 'Windows' | 'Android'; version: string }) {
  const own = versions.filter((one) => one.system === system)
  const before = own[own.findIndex((one) => one.version === version) + 1]?.version
  const found =
    before === undefined
      ? []
      : guidesOfVersion(system === 'Android' ? 'android' : 'windows', version, before)
  if (found.length === 0) return null
  return (
    <p>
      Guides for it:{' '}
      {found.map(({ path, name }, place) => (
        <Fragment key={path}>
          {place > 0 && ', '}
          <TextLink href={path}>{name}</TextLink>
        </Fragment>
      ))}
    </p>
  )
}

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
              name={`${version} for ${system}`}
            >
              <p className="text-muted-foreground">
                <time dateTime={publishedAt}>{dayText(publishedAt)}</time>
              </p>
              <Notes text={notes} />
              <Guides system={system} version={version} />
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
