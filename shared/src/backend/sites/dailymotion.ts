type Lists = Record<string, unknown>
interface DailymotionJson {
  subtitles?: Lists | null
}

/**
 * Dailymotion lists the text of its speech recognition like real subtitles, as "en-auto", and the same
 * text once more without a language.
 */
export function withCaptionsApart(value: unknown): unknown {
  const video = value as DailymotionJson | null
  const all = Object.entries(video?.subtitles ?? {})
  const isAutomatic = ([id]: [string, unknown]) => id.endsWith('-auto')
  if (!all.some(isAutomatic)) return value
  return {
    ...video,
    subtitles: Object.fromEntries(all.filter((one) => !isAutomatic(one) && one[0] !== 'und')),
    automatic_captions: Object.fromEntries(all.filter(isAutomatic)),
  }
}
