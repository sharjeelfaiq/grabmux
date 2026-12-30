import type { KeptTextsState, RequestInput, TextMatch, TextOutcome, VideoTextReply } from './api'

/** The part of window.grabmux about what is said in videos. */
export interface TextApi {
  getText(input: RequestInput<'text:get'>): Promise<VideoTextReply>
  stopText(): Promise<null>
  copyText(input: RequestInput<'text:copy'>): Promise<TextOutcome>
  saveText(input: RequestInput<'text:save'>): Promise<TextOutcome>
  /** Only in the saved videos. */
  findInTexts(input: RequestInput<'texts:find'>): Promise<TextMatch[]>
  getKeptTexts(): Promise<KeptTextsState>
  addTexts(): Promise<KeptTextsState>
  stopTexts(): Promise<KeptTextsState>
  deleteTexts(): Promise<KeptTextsState>
}
