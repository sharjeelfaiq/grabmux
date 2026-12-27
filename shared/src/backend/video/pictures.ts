export interface Pictures {
  thumbnail?: string | null
  thumbnails?: { url: string; width?: number | null; height?: number | null }[] | null
}

/** Wide enough for the lists. */
const PICTURE_WIDTH = 320
const MOST_COVERS = 4

/** The largest one first, because not every address of a site works. */
export function coversOf({ thumbnail, thumbnails }: Pictures): string[] {
  const others = (thumbnails ?? [])
    .filter(({ width }) => width && width >= PICTURE_WIDTH)
    .sort((a, b) => b.width! - a.width!)
    .map(({ url }) => url)
  return [...new Set([...(thumbnail ? [thumbnail] : []), ...others])].slice(0, MOST_COVERS)
}

export function pictureOf({ thumbnail, thumbnails }: Pictures): string | null {
  const small = (thumbnails ?? [])
    .filter(({ width }) => width && width >= PICTURE_WIDTH)
    .sort((a, b) => a.width! - b.width!)[0]
  return small?.url ?? thumbnail ?? null
}
