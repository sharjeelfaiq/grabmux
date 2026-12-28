import { describe, expect, it } from 'vitest'
import type { Session } from 'electron'
import {
  contentSecurityPolicy,
  denyPermissions,
  secureWebPreferences,
} from '../../../src/main/window/security'

describe('window safety settings', () => {
  it('isolates and sandboxes the page', () => {
    expect(secureWebPreferences).toMatchObject({
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    })
  })

  it('allows no inline scripts and no connections in a packaged build', () => {
    const policy = contentSecurityPolicy()
    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain("script-src 'self';")
    expect(policy).toContain("connect-src 'none'")
    // Only the videos of the history, see saved-files.test.ts.
    expect(policy).toContain("media-src 'self' saved:;")
    expect(policy).not.toContain('unsafe')
  })

  it('lets the page list the loudspeakers and fill the screen, and use nothing else', () => {
    type Check = Parameters<Session['setPermissionCheckHandler']>[0]
    type Request = Parameters<Session['setPermissionRequestHandler']>[0]
    let check: Check = null
    let request: Request = null
    denyPermissions({
      setPermissionCheckHandler: (handler: Check) => void (check = handler),
      setPermissionRequestHandler: (handler: Request) => void (request = handler),
    } as Session)
    const may = (permission: string, mediaType?: string) =>
      check!(null, permission as 'media', '', { mediaType } as never)
    expect(may('media', 'audio')).toBe(true)
    expect(may('media', 'video')).toBe(false)
    expect(may('geolocation')).toBe(false)
    // Without a yes to this, no page hears anything through a microphone.
    const answers: boolean[] = []
    for (const permission of ['media', 'pointerLock', 'fullscreen'] as const)
      request!(null as never, permission, (isAllowed) => answers.push(isAllowed), {} as never)
    expect(answers).toEqual([false, false, true])
  })

  it('opens only the development server socket during development', () => {
    expect(contentSecurityPolicy('http://localhost:5173/')).toContain(
      "connect-src 'self' ws://localhost:5173",
    )
  })
})
