/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo/android',
  // The shared code uses the packages of this folder too.
  modulePaths: ['<rootDir>/node_modules'],
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/native/setup.ts'],
  testMatch: ['<rootDir>/tests/unit/**/*.test.ts?(x)'],
  // The first test of a file waits until everything is loaded, and Windows takes longer for that.
  testTimeout: process.platform === 'win32' ? 20_000 : 5_000,
  moduleNameMapper: {
    '^@shared/(.*)$': '<rootDir>/../shared/src/$1',
    '^@platform/(.*)$': '<rootDir>/src/platform/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
    // What only Android has. Programs and files are real ones of this computer.
    '(.*)/modules/grabmux-engine/sending$': '<rootDir>/tests/native/sending.ts',
    '(.*)/modules/grabmux-engine/backup$': '<rootDir>/tests/native/backup.ts',
    '(.*)/modules/grabmux-engine/listening$': '<rootDir>/tests/native/listening.ts',
    '(.*)/modules/grabmux-engine/steady-swipe$': '<rootDir>/tests/native/steady-swipe.ts',
    '(.*)/modules/grabmux-engine/changing-shape$': '<rootDir>/tests/native/changing-shape.tsx',
    '(.*)/modules/grabmux-engine/swipe-away$': '<rootDir>/tests/native/swipe-away.ts',
    '(.*)/modules/grabmux-engine$': '<rootDir>/tests/native/engine.ts',
    '^expo-sqlite$': '<rootDir>/tests/native/sqlite.ts',
    '^expo-video$': '<rootDir>/tests/native/video.tsx',
    '^zod$': '<rootDir>/node_modules/zod',
    '^zustand$': '<rootDir>/node_modules/zustand',
  },
}
