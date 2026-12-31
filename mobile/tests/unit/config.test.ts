import { APP_NAME } from '@shared/app-info'
import type { ExportedConfig } from 'expo/config-plugins'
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

/** What becomes of the first screen that Expo writes. */
async function changed(contents: string): Promise<string> {
  const change = (config as ExportedConfig).mods?.android?.mainActivity
  const modResults = { language: 'kt', contents }
  const { modResults: result } = (await change!({
    ...config,
    modResults,
    modRequest: {},
  } as never)) as {
    modResults: typeof modResults
  }
  return result.contents
}

it('lets the first screen wait until its window has a size, see MeasuredDelegate.kt', async () => {
  const usual = `import expo.modules.ReactActivityDelegateWrapper
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})`
  expect(await changed(usual)).toBe(`import app.grabmux.engine.MeasuredDelegate
import expo.modules.ReactActivityDelegateWrapper
          MeasuredDelegate(this, mainComponentName))`)
  await expect(changed(usual.replace('fabricEnabled', 'isFabric()'))).rejects.toThrow(
    'See MeasuredDelegate.kt',
  )
})
