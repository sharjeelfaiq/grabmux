import { Notes } from '@/components/notes'
import { OnThisPage } from '@/components/on-this-page'
import { Page } from '@/components/page'
import { Bullets, Row, Rows, TextLink, TextPage } from '@/components/parts'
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
    <>
      <p>Guides for it:</p>
      <div className="gap-x-10 sm:columns-2">
        <Bullets>
          {found.map(({ path, name }) => (
            <li key={path} className="break-inside-avoid">
              <TextLink href={path}>{name}</TextLink>
            </li>
          ))}
        </Bullets>
      </div>
    </>
  )
}

const placeOf = ({ system, version }: (typeof versions)[number]) => ({
  id: system === 'Android' ? `android-${version}` : `v${version}`,
  name: `${version} for ${system}`,
})

export default function ReleasesPage() {
  return (
    <Page {...PAGE}>
      <TextPage
        title="Release notes"
        intro={
          <>
            <OnThisPage places={versions.map(placeOf)} />
            <p>
              What is new in each version, newest first. To get the newest one, go to{' '}
              <TextLink href="/download">Download</TextLink>.
            </p>
          </>
        }
      >
        <Rows>
          {versions.map((one) => {
            const { system, version, publishedAt, page, notes } = one
            return (
              <Row key={page} {...placeOf(one)}>
                <p className="text-muted-foreground">
                  <time dateTime={publishedAt}>{dayText(publishedAt)}</time>
                </p>
                <Notes text={notes} />
                <Guides system={system} version={version} />
                <p>
                  <TextLink href={page}>Version {version} on GitHub</TextLink>
                </p>
              </Row>
            )
          })}
        </Rows>
        <p className="mt-8">
          Every version, with its source files, is on{' '}
          <TextLink href={ALL_VERSIONS}>the page of all versions on GitHub</TextLink>.
        </p>
      </TextPage>
    </Page>
  )
}
