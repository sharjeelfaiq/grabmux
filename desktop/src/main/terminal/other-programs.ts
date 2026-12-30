import type { BackendOptions } from '@shared/backend/options'
import { aiFile, aiSetup } from '../ai/ai-setup'
import { terminalSetup } from './terminal-setup'
import type { Terminals } from './terminals'

type Options = Required<Pick<BackendOptions, 'aiSetup' | 'aiFile' | 'aiSaves' | 'terminalSetup'>>

/** What the page can learn about terminals and AI apps, and do about them. */
export const otherPrograms = (
  isPackaged: boolean,
  terminals: () => Terminals | undefined,
): Options => ({
  aiSetup: aiSetup(isPackaged),
  aiFile: aiFile(isPackaged),
  aiSaves: {
    running: () => terminals()?.aiSaves.running() ?? 0,
    stop: async () => terminals()?.aiSaves.stop(),
  },
  terminalSetup: () => terminalSetup(isPackaged),
})
