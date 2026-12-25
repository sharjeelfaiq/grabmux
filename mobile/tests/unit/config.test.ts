import { APP_NAME } from '@shared/app-info'
import config from '../../app.config'

it('has the name that the shared code uses', () => {
  expect(config.name).toBe(`${APP_NAME} Test`)
})

it('is a separate app unless it is built for a release', () => {
  expect(config.android?.package).toBe('app.grabmux.dev')
  jest.isolateModules(() => {
    process.env['GRABMUX_BUILD'] = 'release'
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: release } = require('../../app.config') as { default: typeof config }
    delete process.env['GRABMUX_BUILD']
    expect(release.android?.package).toBe('app.grabmux')
    expect(release.name).toBe(APP_NAME)
  })
})
