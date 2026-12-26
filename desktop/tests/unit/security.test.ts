import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, secureWebPreferences } from '../../src/main/security'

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

  it('opens only the development server socket during development', () => {
    expect(contentSecurityPolicy('http://localhost:5173/')).toContain(
      "connect-src 'self' ws://localhost:5173",
    )
  })
})
