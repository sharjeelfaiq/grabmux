import type {
  BelowMatch,
  KeptTextsState,
  RequestInput,
  TextMatch,
  TextOutcome,
  VideoTextReply,
} from './api'

/** The part of window.grabmux about what is said in videos, and about the words below them. */
export interface TextApi {
  getText(input: RequestInput<'text:get'>): Promise<VideoTextReply>
  getWordsBelow(input: RequestInput<'text:below'>): Promise<string>
  openLinkBelow(input: RequestInput<'text:open-link'>): Promise<string | null>
  stopText(): Promise<null>
  copyText(input: RequestInput<'text:copy'>): Promise<TextOutcome>
  saveText(input: RequestInput<'text:save'>): Promise<TextOutcome>
  /** Only in the saved videos. */
  findInTexts(input: RequestInput<'texts:find'>): Promise<TextMatch[]>
  findBelowVideos(input: RequestInput<'texts:find-below'>): Promise<BelowMatch[]>
  getKeptTexts(): Promise<KeptTextsState>
  addTexts(): Promise<KeptTextsState>
  stopTexts(): Promise<KeptTextsState>
  deleteTexts(): Promise<KeptTextsState>
}
