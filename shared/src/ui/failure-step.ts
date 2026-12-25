import './grabmux'
import type { RequestInput } from '@shared/api'
import { FAILURES, type Failure } from '@shared/failures'
import type { Site } from '@shared/sites'

/** What the button of a failure can do. */
export interface FailureActions {
  onTryAgain: () => void
  onReadAgain: () => void
  onAnotherLink: () => void
  onUpdate: () => void
  /** Present when both streams were kept. */
  onMergeAgain?: () => void
}

export interface NextStep {
  label: string
  run: () => void
}

/** The user decides to ask a site again that asked for proof. */
export const tryAnyway = (site: Site = 'youtube', run: () => void): NextStep => ({
  label: 'Try anyway',
  run: () => void grabmux.forgetBotCheck({ site }).then(run, run),
})

/** The usual next step for a failure. */
export function nextStep(
  { kind, site, engineUpdate }: Failure,
  { onTryAgain, onReadAgain, onAnotherLink, onUpdate, onMergeAgain }: FailureActions,
): NextStep | undefined {
  if (kind === 'extraction' && engineUpdate === 'available') {
    return { label: 'Install update and try again', run: onUpdate }
  }
  if (kind === 'extraction' && engineUpdate === 'preview') {
    return { label: 'Install preview and try again', run: onUpdate }
  }
  if (kind === 'bot-check') return tryAnyway(site, onReadAgain)
  const tryAgain = { label: 'Try again', run: onTryAgain }
  return {
    'try-again': tryAgain,
    continue: { label: 'Continue download', run: onTryAgain },
    'merge-again': onMergeAgain ? { label: 'Merge again', run: onMergeAgain } : tryAgain,
    'read-again': { label: 'Read the video again', run: onReadAgain },
    'another-link': { label: 'Use another link', run: onAnotherLink },
    none: undefined,
  }[FAILURES[kind].next]
}

export interface LogButtonsProps {
  log: string
  /** Tells the buttons of a list apart, for screen readers. */
  title?: string
}

/** Opens or copies a log, and answers with what the user should know about it. */
export async function showLog(input: RequestInput<'log:show'>): Promise<string | null> {
  const problem = await grabmux.showLog(input)
  return problem ?? (input.action === 'copy' ? 'The log was copied.' : null)
}
