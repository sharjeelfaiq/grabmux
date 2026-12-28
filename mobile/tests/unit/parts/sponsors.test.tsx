import type { SettingsReply, SponsorReply, Video } from '@shared/api'
import { USUAL_SPONSORS } from '@shared/facts/parts/sponsors'
import { useAppStore } from '@shared/ui/app/app-store'
import { chosenIn } from '@shared/ui/video/choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { SponsorSettings } from '@/features/settings/sponsor-settings'

// The stores listen to it as soon as they are loaded.
Object.assign(globalThis, {
  grabmux: { onDownloadEvent: () => () => undefined, onQueueChange: () => () => undefined },
})
const { VideoOffers } = jest.requireActual<typeof import('@/features/video/video-offers')>(
  '@/features/video/video-offers',
)

// How parts are left out is tested in desktop/tests/engine/sponsors.test.ts.
const video: Video = {
  ...{ id: 'kites_00001', title: 'Red kites', channel: null, durationSeconds: 100 },
  ...{ thumbnailUrl: null, hasPicture: true, qualities: [], compatible: null, chapters: [] },
  ...{ isPartlyProtected: false, heldBack: null, subtitles: [], audio: null, audioM4a: null },
}
const found: SponsorReply = {
  status: 'found',
  parts: [
    { kind: 'sponsor', start: 10, end: 40 },
    { kind: 'selfpromo', start: 90, end: 100 },
  ],
}
const findSponsors = jest.fn(() => Promise.resolve<SponsorReply>(found))
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

function begin(change: Partial<SettingsReply> = {}) {
  const settings = { ...USUAL_SPONSORS, ...change } as SettingsReply
  useAppStore.setState({ settings })
  const setSettings = (wish: Partial<SettingsReply>) =>
    Promise.resolve({ ...useAppStore.getState().settings, ...wish })
  Object.assign(globalThis, { grabmux: { setSettings, findSponsors } })
  useVideoStore.setState({ pieces: [], keepsSponsors: false })
  findSponsors.mockClear()
}

const Settings = () => {
  const settings = useAppStore((state) => state.settings)
  return settings && <SponsorSettings settings={settings} />
}

it('says who is asked before the first time, and lets the user choose what counts', async () => {
  begin()
  await render(<Settings />)
  await press('Sponsor parts: Leave them in')
  await fireEvent.press(screen.getByRole('combobox', { name: 'Sponsor parts: Leave them in' }))
  await fireEvent.press(screen.getByRole('radio', { name: 'Remove' }))
  expect(screen.getByText(/the first four characters/)).toBeOnTheScreen()
  expect(useAppStore.getState().settings?.sponsorParts).toBe('off')
  await press('Ask SponsorBlock')
  expect(useAppStore.getState().settings).toMatchObject({
    ...{ sponsorParts: 'remove', sponsorNoticeRead: true },
  })
  expect(screen.getByText(/CC BY-NC-SA 4.0/)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Own advertising' }))
  expect(useAppStore.getState().settings?.sponsorKinds).toEqual(['sponsor', 'interaction'])
})

it('says what was found in the video or in the part that is saved', async () => {
  begin({ sponsorParts: 'remove' })
  await render(<VideoOffers video={video} />)
  expect(await screen.findByText(/found 2 parts, 0:40 in all/)).toBeOnTheScreen()
  expect(findSponsors).toHaveBeenCalledTimes(1)
  await act(() => useVideoStore.getState().choosePieces([{ start: '0:30', end: '1:00' }]))
  expect(screen.getByText(/found 1 part, 0:10 \(sponsor\)/)).toBeOnTheScreen()
  await press('Save it unchanged')
  expect(chosenIn(useVideoStore.getState(), video).quality.keepsSponsors).toBe(true)
  await press('Leave it out')
  expect(chosenIn(useVideoStore.getState(), video).quality.keepsSponsors).toBeUndefined()
})

it.each([
  ['for another site', { sponsorParts: 'mark' }, 'vimeo:1'],
  ['while the user does not want it', {}, video.id],
] as const)('asks nothing %s', async (_, change, id) => {
  begin(change)
  await render(<VideoOffers video={{ ...video, id }} />)
  expect(findSponsors).not.toHaveBeenCalled()
  expect(screen.queryByText(/SponsorBlock/)).toBeNull()
})
