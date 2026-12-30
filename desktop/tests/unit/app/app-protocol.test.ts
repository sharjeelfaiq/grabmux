import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ protocol: {} }))
const { resolvePageFile } = await import('../../../src/main/app/app-protocol')

const root = resolve('page')

describe('resolvePageFile', () => {
  it('finds files inside the page folder', () => {
    expect(resolvePageFile(root, 'app://grabmux/assets/a.js')).toBe(join(root, 'assets', 'a.js'))
  })

  it.each([
    'app://grabmux/..%2Fsecret.html',
    'app://grabmux/..%5C..%5Csecret.html',
    'app://grabmux/%',
    'app://grabmux/',
  ])('refuses %s', (url) => {
    expect(resolvePageFile(root, url)).toBeUndefined()
  })
})
