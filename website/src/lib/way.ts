export interface Place {
  name: string
  path: string
}

/** The pages above a page, from the top. Only a page about a message shows them: the others have the side bar. */
export const wayTo = (path: string): Place[] =>
  path.startsWith('/help/')
    ? [
        { name: 'Docs', path: '/docs' },
        { name: 'Messages', path: '/docs/messages' },
      ]
    : []
