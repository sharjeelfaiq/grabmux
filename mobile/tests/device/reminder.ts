import engine from '../../modules/grabmux-engine'
import { check, pause, test } from './harness'

test('hears from Android when a reminder is due, and not when it was taken back', async () => {
  let calls = 0
  const count = () => calls
  const listener = engine.addListener('onReminder', () => void calls++)
  try {
    await engine.setReminder(Date.now() + 2000, 'Taken back', 'Nobody sees this.', null)
    await engine.setReminder(null, '', '', null)
    await pause(6000)
    check(count() === 0, 'A reminder came that was taken back')
    // The queue has an alarm of its own, and must not lose it to a reminder.
    await engine.setReminder(
      Date.now() + 2000,
      'Your videos are waiting',
      'Open Grabmux.',
      'needs-you',
    )
    await engine.setAlarm(null, '', '', '', null)
    for (let i = 0; i < 60 && count() === 0; i++) await pause(1000)
    check(count() === 1, 'Android did not call')
  } finally {
    listener.remove()
    await engine.setReminder(null, '', '', null)
  }
})
