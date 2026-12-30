/** The name of a heading in the address, such as #check-the-file. */
export const placeName = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** A heading that a link leads to. */
export interface Place {
  id: string
  name: string
}

export const placesOf = (headings: readonly string[]): Place[] =>
  headings.map((name) => ({ id: placeName(name), name }))
