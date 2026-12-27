export interface Place {
  name: string
  path: string
}

/** The pages above a page, from the top. Pages on the first level have none. */
export const wayTo = (path: string): Place[] =>
  path.startsWith('/help/')
    ? [
        { name: 'Help', path: '/help' },
        { name: 'Messages', path: '/help#messages' },
      ]
    : []
