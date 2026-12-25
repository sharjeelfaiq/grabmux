const HOST_NAME = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)+$/i

/** The address in a text, also without https:// before it. Nothing for other words. */
export function parseUrl(input: string): URL | undefined {
  if (/\s/.test(input)) return undefined
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(input)
  if (hasScheme && !/^https?:\/\//i.test(input)) return undefined
  try {
    const url = new URL(hasScheme ? input : `https://${input}`)
    return HOST_NAME.test(url.hostname) ? url : undefined
  } catch {
    return undefined
  }
}
