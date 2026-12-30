import { expect, it } from 'vitest'
import { androidVersion } from '../../src/facts/app/release-tags'

it('knows an Android version by its tag', () => {
  expect(androidVersion('android-1.0.0')).toBe('1.0.0')
  for (const tag of ['1.5.0', 'v1.5.0', 'android-1.0', 'android-1.0.0-beta', 'Android-1.0.0']) {
    expect(androidVersion(tag), tag).toBeUndefined()
  }
})
