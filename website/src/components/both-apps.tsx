import { Fragment } from 'react'
import { MainButton } from '@/components/parts'
import { formatBytes } from '@app/common/format-bytes'
import type { AppFile } from '@/lib/releases'
import { hasSites, isBothNew, isPcAhead, newest } from '@/lib/site'

const STATUSES = {
  name: 'WhatsApp statuses',
  pc: 'Not on a PC, where WhatsApp keeps them in no open folder.',
  phone: 'Saves the photos and videos of statuses that you have already seen in WhatsApp.',
}

const rowsFor = (app: AppFile) => [
  {
    name: 'Runs on',
    pc: 'PCs with 64-bit Windows 11. Windows 10 has not been tested.',
    phone:
      '64-bit phones and tablets with Android 10 or newer. It was tested on only one real phone so far.',
  },
  {
    name: 'Newest version',
    pc: `${newest.version}, ${formatBytes(newest.bytes)}`,
    phone: `${app.version}, ${formatBytes(app.bytes)}`,
  },
  {
    name: 'Where files go',
    pc: 'Your Downloads folder, or any other folder.',
    phone: 'The folder Grabmux in your Downloads, or another one.',
  },
  {
    name: 'Chosen at first',
    pc: 'The best quality.',
    phone: '“Plays anywhere”, because many phones cannot play the best quality well.',
  },
  {
    name: 'While you do other things',
    pc: 'Keep Grabmux open. It keeps the PC awake until the download ends.',
    phone:
      'It goes on in other apps and with the screen off. Android 15 and newer allow about 6 hours of this a day.',
  },
  ...(isBothNew ? [STATUSES] : []),
]

const CELL = 'px-4 pt-1.5 pb-4 align-top sm:px-6 md:pt-4'

/** What is different between the two apps, line by line. */
export function BothApps({ app }: { app: AppFile }) {
  return (
    <section className="mx-auto max-w-[1180px] px-5 py-16 lg:py-24">
      <h2 className="title-part">Two apps, the same choices</h2>
      <p className="mt-5 mb-10 max-w-[56ch] text-[20px] leading-normal text-muted-foreground">
        {hasSites
          ? `Links, qualities, subtitles, the queue and the history work the same way on both. ${isPcAhead ? 'The app for Windows already has more sites, playlists, channels and live streams. This is what else differs.' : 'This is what differs.'}`
          : 'Links, qualities, subtitles, the queue and the history are in both. The phone app already has a newer look and more sites. This is what else differs.'}
      </p>
      <table className="w-full table-fixed border-separate border-spacing-0 text-left max-md:text-[16px]">
        <thead>
          <tr className="text-[21px] font-bold tracking-[-0.01em]">
            <td className="w-[22%] max-md:hidden" />
            <th scope="col" className="rounded-tl-lg bg-muted px-4 py-4 sm:px-6">
              Windows
            </th>
            <th scope="col" className="rounded-tr-lg bg-muted px-4 py-4 sm:px-6">
              Android
            </th>
          </tr>
        </thead>
        <tbody>
          {rowsFor(app).map(({ name, pc, phone }) => (
            <Fragment key={name}>
              <tr className="md:hidden">
                <th scope="colgroup" colSpan={2} className="px-4 pt-4 font-semibold sm:px-6">
                  {name}
                </th>
              </tr>
              <tr>
                <th
                  scope="row"
                  className="border-b border-border py-4 pr-6 align-top font-semibold max-md:hidden"
                >
                  {name}
                </th>
                {[pc, phone].map((text, place) => (
                  <td key={place} className={`${CELL} border-b border-border`}>
                    {text}
                  </td>
                ))}
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
      <div className="mt-8 flex flex-wrap gap-3 md:pl-[22%]">
        <MainButton href="/download">Get it for Windows</MainButton>
        <MainButton href="/download#android">Get it for Android</MainButton>
      </div>
    </section>
  )
}
