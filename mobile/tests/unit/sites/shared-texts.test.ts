import { linkIn } from '@/backend/opened-link'

/** What the apps write around a link when somebody presses Share. Those of other sites are in rules.test.ts. */
it.each([
  ['YouTube', 'https://youtu.be/kites_00001?si=AbC123'],
  ['YouTube Shorts', 'https://youtube.com/shorts/kites_00001?feature=share'],
  ['Chrome', 'https://www.youtube.com/watch?v=kites_00001'],
  ['Firefox', 'Red kites - YouTube\nhttps://m.youtube.com/watch?v=kites_00001'],
  ['WhatsApp', 'Look at this!! https://youtu.be/kites_00001 😀'],
  ['Gmail', 'Red kites (https://youtu.be/kites_00001).'],
  ['Telegram', 'https://youtu.be/kites_00001\n\nRed kites over the hill'],
  ['Google', 'Red kites https://www.youtube.com/watch?v=kites_00001&t=12s via Google'],
])('finds the video in what %s shares', (_, text) => {
  expect(linkIn(text)).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=kites_00001(#t=12)?$/)
})
