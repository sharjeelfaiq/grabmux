/** The website that led here, without the page of it. Such an address can hold what someone searched for. */
export function siteOf(referrer: string): string {
  const site = /^[a-z][a-z\d+.-]*:\/\/[^/?#]+/i.exec(referrer)?.[0]
  return site ? `${site}/` : ''
}

/** Some websites and apps name themselves only in the address. Nothing else of it is kept. */
export function whereFrom(search: string): string {
  const source = new URLSearchParams(search).get('utm_source') ?? ''
  return /^[\w.-]{1,40}$/.test(source) ? `?utm_source=${source}` : ''
}
