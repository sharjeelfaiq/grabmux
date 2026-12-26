import './grabmux'
import type { RequestInput } from '@shared/api'
import { asksForPassword, FAILURES, type Failure } from '@shared/failures'
import type { Site } from '@shared/sites'
import { create } from 'zustand'
import { startText, usePlannedStore, waitLabel } from './planned-store'

/** What the button of a failure can do. */
interface FailureActions {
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

export interface FailureMessageProps extends Omit<FailureActions, 'onUpdate'> {
  failure: Failure
  /** Something else that went wrong while dealing with the failure. */
  problem?: string
  onDeleteFiles?: () => void
  /** Reads the video with a password that the user types. Only where a video is shown. */
  onPassword?: (password: string) => void
  /** Without it, the update is installed here before the next try. */
  onUpdate?: () => void
}

/** The failure whose update is being installed, or could not be. */
const useFixStore = create<{ failure: Failure | null; problem: string | null }>(() => ({
  failure: null,
  problem: null,
}))

/** What the message of a failure offers, and how that goes. */
export function useNextStep(props: FailureMessageProps): { step?: NextStep; note?: string } {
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
