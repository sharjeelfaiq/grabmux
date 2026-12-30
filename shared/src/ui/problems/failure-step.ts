import '@shared/ui/common/grabmux'
import type { RequestInput } from '@shared/api'
import { asksForPassword, explain, FAILURES, type Failure } from '@shared/facts/problems/failures'
import { hasSignIn } from '@shared/facts/sites/sites'
import { create } from 'zustand'
import { keepAndRemind, tryAgain, type NextStep } from '@shared/ui/sign-in/bot-check'
import { signInOf } from '@shared/ui/sign-in/sign-in'
import { startText, usePlannedStore, waitLabel } from '@shared/ui/live/planned-store'

/** What the button of a failure can do. */
interface FailureActions {
  onTryAgain: () => void
  onReadAgain: () => void
  onAnotherLink: () => void
  onUpdate: () => void
  /** Present when both streams were kept. */
  onMergeAgain?: () => void
}

/** Opens the log and the ways to tell about a problem. */
export const LOG_AND_REPORT = 'Log and report'

/** Opens the page of the website about this problem. */
export const WHAT_IT_MEANS = 'What this means'
export const WHAT_IT_MEANS_LABEL = `${WHAT_IT_MEANS}, opens in your browser`

/** What both apps show about a problem. More buttons can follow. */
export interface FailureReportProps {
  failure: Failure
  message: string
  note?: string
  step?: NextStep
  /** Beside a main step that waits. */
  again?: NextStep
  onSignedIn: () => void
}

/** What stands in it besides the message. */
export function reportParts(failure: Failure) {
  const { title, next } = explain(failure.kind, failure.site)
  const site = failure.site ?? 'youtube'
  const canSignIn = failure.signIn && hasSignIn(site)
  return {
    title,
    /** Another folder may help. */
    asksForFolder: next === 'continue',
    isBotCheck: failure.kind === 'bot-check',
    signIn: canSignIn
      ? {
          site,
          label: failure.signIn === 'none' ? `Use ${signInOf(site)}` : 'Replace the sign-in',
        }
      : null,
  }
}

export type { NextStep } from '@shared/ui/sign-in/bot-check'

/** Installs what a failure offers. Answers with a problem or null. */
export async function installFix({ engineUpdate }: Failure): Promise<string | null> {
  const install =
    engineUpdate === 'preview'
      ? grabmux.useEngineChannel({ channel: 'preview' })
      : grabmux.installEngines()
  const status = await install.catch(() => null)
  return status ? (status.problem ?? null) : 'The update could not be installed.'
}

/** The usual next step for a failure. */
function nextStep(
  { kind, site, engineUpdate }: Failure,
  { onTryAgain, onReadAgain, onAnotherLink, onUpdate, onMergeAgain }: FailureActions,
): NextStep | undefined {
  if (kind === 'extraction' && engineUpdate === 'available') {
    return { label: 'Install update and try again', run: onUpdate }
  }
  if (kind === 'extraction' && engineUpdate === 'preview') {
    return { label: 'Install preview and try again', run: onUpdate }
  }
  if (kind === 'bot-check') return tryAgain(site, onReadAgain)
  const again = { label: 'Try again', run: onTryAgain }
  return {
    'try-again': again,
    continue: { label: 'Continue download', run: onTryAgain },
    'merge-again': onMergeAgain ? { label: 'Merge again', run: onMergeAgain } : again,
    'read-again': { label: 'Read the video again', run: onReadAgain },
    'another-link': { label: 'Use another link', run: onAnotherLink },
    none: undefined,
  }[FAILURES[kind].next]
}

export interface FailureMessageProps extends Omit<FailureActions, 'onUpdate'> {
  failure: Failure
  /** Something else that went wrong while dealing with the failure. */
  problem?: string
  onDeleteFiles?: () => void
  /** Reads the video with a password that the user types. Only where a video is shown. */
  onPassword?: (password: string) => void
  /** Puts the video into the queue, where it waits after a bot check. */
  keep?: (() => Promise<void>) | undefined
  /** Without it, the update is installed here before the next try. */
  onUpdate?: () => void
}

/** The failure whose update is being installed, or could not be. */
const useFixStore = create<{ failure: Failure | null; problem: string | null }>(() => ({
  failure: null,
  problem: null,
}))

interface Offer {
  step?: NextStep
  note?: string
  /** For someone who does not want to wait, where waiting is the main step. */
  again?: NextStep
}

/** What the message of a failure offers, and how that goes. */
export function useNextStep(props: FailureMessageProps): Offer {
  const { failure, problem, onReadAgain, onPassword } = props
  const fix = useFixStore()
  const planned = usePlannedStore()
  const onUpdate = async () => {
    useFixStore.setState({ failure, problem: null })
    const problem = await installFix(failure)
    useFixStore.setState({ failure: problem === null ? null : failure, problem })
    if (problem === null) onReadAgain()
  }
  // The field for it has a button of its own.
  if (onPassword && asksForPassword(failure.kind)) return {}
  if (failure.planned) {
    const facts = failure.planned
    // After that it is in the list of those that have not started, so its panel can go.
    const wait = async () => void ((await planned.wait(facts)) && props.onAnotherLink())
    return {
      step: { label: waitLabel(facts), run: () => void wait() },
      note: planned.problem ?? startText(facts),
    }
  }
  if (failure.kind === 'bot-check' && props.keep) {
    const step = keepAndRemind(failure, props.keep, props.onAnotherLink)
    return { step, again: tryAgain(failure.site, onReadAgain) }
  }
  const isThis = fix.failure === failure
  if (isThis && !fix.problem) return { note: 'Grabmux tests the update, then goes on.' }
  const step = nextStep(failure, { onUpdate: () => void onUpdate(), ...props })
  return { step, note: (isThis && fix.problem) || problem }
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
