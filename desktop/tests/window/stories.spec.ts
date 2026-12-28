import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { DetailsReply, Video } from '../../../shared/src/api'
import { fakeDetails, fakeStart, sampleVideo, startedDownloads } from './fake-details'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, downloadButton, panel } from './screen'

// How the photos and videos of a story are read is in mobile/tests/unit/engines/read-stories.test.ts.
const LINK = 'https://www.instagram.com/stories/kites/'
const idOf = (end: string) => `instagram:stories/kites/3570766765028588${end}`
const photo = (end: string): Video => ({
  ...sampleVideo,
  ...{ id: idOf(end), title: 'Photo by kites', durationSeconds: null, isPhoto: true },
  ...{ qualities: [], compatible: null, audio: null, audioM4a: null },
})
const clip: Video = { ...sampleVideo, id: idOf('803'), title: 'Video by kites', durationSeconds: 9 }
const story = (...videos: [Video, ...Video[]]): { reply: DetailsReply } => ({
  reply: {
    status: 'ok',
    video: videos[0],
    ...(videos.length > 1 && { post: { videos, photos: 0 } }),
  },
})

let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  app = await launchApp(newProfile())
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

test('warns before the first story, and then offers its photos and videos together', async () => {
  await fakeDetails(app, { [LINK]: story(photo('801'), photo('802'), clip) })
  await pasteLink(page, LINK)
  await expect(panel(page)).toContainText('Instagram can warn or block an account')
  await button(page, 'Open the story').click()
  await expect(panel(page)).toContainText('1 video and 2 photos in this story')
  await expect(downloadButton(page)).toContainText('Download 1 video and 2 photos')
  // The first one is a photo, and the video keeps its qualities all the same.
  await expect(panel(page).getByRole('radio', { name: /^Best,/ })).toBeVisible()
})

test('has nothing to choose for a photo alone', async () => {
  await fakeDetails(app, { [LINK]: story(photo('801')) })
  await fakeStart(app, { ok: true, jobId: 'photo', warnings: [] })
  await pasteLink(page, LINK)
  await button(page, 'Open the story').click()
  await expect(panel(page)).toContainText('Photo by kites')
  await expect(panel(page).getByRole('radio')).toHaveCount(0)
  await expect(panel(page).getByRole('button', { name: /^Options/ })).toHaveCount(0)
  await expect(downloadButton(page)).toHaveText('Download')
  await downloadButton(page).click()
  await expect
    .poll(() => startedDownloads(app))
    .toMatchObject([{ videoId: idOf('801'), quality: { kind: 'photo' } }])
})
