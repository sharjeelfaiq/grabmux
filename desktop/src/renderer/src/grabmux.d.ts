import type { GrabmuxApi } from '@shared/api'

declare global {
  interface Window {
    grabmux: GrabmuxApi
  }
}
