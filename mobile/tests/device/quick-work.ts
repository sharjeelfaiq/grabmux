import { WorkNotice } from '../../src/backend/work-notice'
import { pause, test } from './harness'

test('is not closed by Android when work ends as soon as it has begun, 200 times', async () => {
  const nothing = () => undefined
  const video = { id: 'localvid_01', title: 'Local: clip' }
  const buttons = { canPause: false, cancel: () => Promise.resolve(), pause: nothing }
  const work = { video, isAskedFor: true, ...buttons }
  const notice = new WorkNotice(
    () => work,
    () => ({ known: () => null }),
    () => true,
    nothing,
  )
  for (let i = 0; i < 200; i++) {
    notice.keepAwake(true)
    // Sometimes Android has begun by then, and sometimes not.
    await pause(i % 40)
    notice.keepAwake(false)
  }
  // Android closes an app a moment later, and then no result of these tests arrives.
  await pause(12_000)
})
