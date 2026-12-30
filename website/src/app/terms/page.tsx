import { LegalPage } from '@/components/legal-page'
import { Bullets, Row, TextLink } from '@/components/parts'
import { CONTACT, has, pageMetadata } from '@/lib/site'

const PAGE = {
  path: '/terms',
  title: 'Terms: which videos you may save with Grabmux',
  description:
    'What you may use Grabmux for: only videos you own or have permission to save. No warranty, and no connection with YouTube or Google.',
}
export const metadata = pageMetadata(PAGE)

export default function TermsPage() {
  return (
    <LegalPage
      page={PAGE}
      title="Terms"
      intro="They apply to this website and to the Grabmux app that it offers."
    >
      <Row name="Only videos you may save">
        <p className="font-semibold">
          You may use Grabmux only for videos you own or have permission to save.
        </p>
        <p>
          Permission can come from the owner of the video or from the law where you live. You are
          responsible for having it, and for what you do with the file afterwards.
          {has('statuses') && ' The same counts for the photos and videos of WhatsApp statuses.'}
        </p>
        <p>
          <TextLink href="https://www.youtube.com/t/terms">YouTube&apos;s terms</TextLink> generally
          prohibit downloading without permission. Copyright applies to a video also when everyone
          can watch it for free.
        </p>
      </Row>
      <Row name="What Grabmux is not for">
        <Bullets>
          <li>Saving or sharing other people&apos;s work without their permission</li>
          <li>Private, members-only or purchased videos</li>
          <li>Getting around copy protection</li>
        </Bullets>
      </Row>
      <Row name="No warranty">
        <p>
          Grabmux and this website are free and come as they are, without any warranty, as far as
          the law allows. YouTube and the other sites can change at any time, and Grabmux may then
          stop working. Sections 15 and 16 of the{' '}
          <TextLink href="/licences">licence of Grabmux</TextLink> say this in full.
        </p>
      </Row>
      <Row name="Independent of YouTube and Google">
        <p>
          Grabmux is an independent project. It is not made, approved or sponsored by YouTube or
          Google. YouTube is a trademark of Google LLC and is named here only to say what Grabmux
          works with. The same holds for{' '}
          <TextLink href="/sites">the other sites that it works with</TextLink> and their names.
        </p>
      </Row>
      <Row name="Copyright questions">
        <p>
          This website and Grabmux&apos;s project page hold no videos of other people. If you think
          that something here uses your work, tell us{' '}
          <TextLink href={CONTACT}>in the public issues on GitHub</TextLink>. Name the work and the
          page. Everyone can read it, so leave out anything private.
        </p>
      </Row>
      <Row name="Changes">
        <p>If these terms change, the new text and its date appear on this page.</p>
      </Row>
    </LegalPage>
  )
}
