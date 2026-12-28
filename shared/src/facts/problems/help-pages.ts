import type { FailureKind } from './failures'

/**
 * Messages that no published version has yet, so the website has no page about them. "What this means"
 * opens Help for them. Take out what a new version brings.
 */
export const WITHOUT_PAGE: readonly FailureKind[] = [
  'server',
  'stuck',
  'file-too-large',
  'story-ended',
  'account-check',
]
