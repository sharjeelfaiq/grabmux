import type { RequestInput } from './api'
import type { AiActivity, AiSetup } from './messages/ai-apps'
import type { TerminalSetup } from './messages/terminal'

/** The part of window.grabmux about other programs on the PC. */
export interface ProgramsApi {
  getAiSetup(): Promise<AiSetup | null>
  copyAiSetup(input: RequestInput<'ai:copy-setup'>): Promise<null>
  /** Shows the setup file for Claude in its folder. */
  showAiFile(): Promise<null>
  getAiActivity(): Promise<AiActivity>
  /** Ends what they are saving. The switches in Settings decide whether they may begin something new. */
  stopAiSaves(): Promise<null>
  getTerminalSetup(): Promise<TerminalSetup | null>
  copyTerminalLine(input: RequestInput<'terminal:copy'>): Promise<null>
}
