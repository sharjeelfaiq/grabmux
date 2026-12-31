import type { ExpoConfig } from 'expo/config'
import { withMainActivity } from 'expo/config-plugins'
import project from './package.json'

/** The same as in shared/src/app-info.ts, which Expo cannot read here. A test compares them. */
const APP_NAME = 'Grabmux'

/**
 * Only a release build is the real app. Every other build is a separate app, so that it can be
 * on the same phone and never replaces the real one.
 */
const isRelease = process.env['GRABMUX_BUILD'] === 'release'

const [major = 0, minor = 0, patch = 0] = project.version.split('.').map(Number)

const config: ExpoConfig = {
  name: isRelease ? APP_NAME : `${APP_NAME} Test`,
  slug: 'grabmux',
  version: project.version,
  platforms: ['android'],
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  scheme: 'grabmux',
  extra: { isRelease },
  icon: './assets/icon.png',
  android: {
    package: isRelease ? 'app.grabmux' : 'app.grabmux.dev',
    // Android compares this number. Each part of the version has room for 99.
    versionCode: major * 10_000 + minor * 100 + patch,
    allowBackup: false,
    adaptiveIcon: {
      foregroundImage: './assets/icon-front.png',
      monochromeImage: './assets/icon-one-colour.png',
      backgroundColor: '#ffc629',
    },
    intentFilters: [
      // The code on a PC, which the camera reads. The website names this app, so Android opens it at once.
      {
        action: 'VIEW',
        autoVerify: true,
        category: ['DEFAULT', 'BROWSABLE'],
        data: [{ scheme: 'https', host: 'grabmux.app', path: '/connect' }],
      },
    ],
    // Everything that Expo or a package would add without a need for it.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
    ],
  },
  plugins: [
    // On Android the name of a font is the name of its file.
    [
      'expo-font',
      {
        fonts: [
          './assets/fonts/GoogleSans-Regular.ttf',
          './assets/fonts/GoogleSans-SemiBold.ttf',
          './assets/fonts/GoogleSans-Bold.ttf',
        ],
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/splash.png',
        imageWidth: 112,
        backgroundColor: '#ffffff',
        dark: { image: './assets/splash.png', backgroundColor: '#0e100f' },
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          minSdkVersion: 29,
          // Android runs a program only from a real file, so the engine must not stay packed.
          useLegacyPackaging: true,
          // The tests on the emulator talk to a small server on the same computer.
          usesCleartextTraffic: process.env['EXPO_PUBLIC_DEVICE_TESTS'] === '1',
        },
      },
    ],
  ],
}

/** Expo writes MainActivity anew before each build. MeasuredDelegate.kt says why the app needs its own part there. */
const withMeasuredStart = (before: ExpoConfig): ExpoConfig =>
  withMainActivity(before, (mod) => {
    const usual = /object : DefaultReactActivityDelegate\([^)]*\)\s*\{\s*\}/
    const place = 'import expo.modules.ReactActivityDelegateWrapper\n'
    const text = mod.modResults.contents.replaceAll('\r\n', '\n')
    if (!usual.test(text) || !text.includes(place)) {
      throw new Error('The MainActivity of Expo looks different now. See MeasuredDelegate.kt')
    }
    mod.modResults.contents = text
      .replace(usual, 'MeasuredDelegate(this, mainComponentName)')
      .replace(place, `import app.grabmux.engine.MeasuredDelegate\n${place}`)
    return mod
  })

export default withMeasuredStart(config)
