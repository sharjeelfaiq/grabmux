/** The day of 20261225, as yt-dlp writes it. */
export function dayOf(date: string | null | undefined): string | null {
  const [, year, month, day] = /^(\d{4})(\d\d)(\d\d)$/.exec(date ?? '') ?? []
  return year ? `${year}-${month}-${day}` : null
}
