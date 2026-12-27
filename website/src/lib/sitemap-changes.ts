const entriesOf = (sitemap: string) =>
  new Map(
    [...sitemap.matchAll(/<url>\s*<loc>(.*?)<\/loc>([\s\S]*?)<\/url>/g)].map(
      ([, address, rest]) => [address!, rest!.replace(/\s+/g, '')],
    ),
  )

/** The pages that are new, have another day, or are gone. Search engines want to know all three. */
export function changedPages(before: string, now: string): string[] {
  const [old, present] = [entriesOf(before), entriesOf(now)]
  if (present.size === 0) throw new Error('The sitemap is empty')
  return [
    ...[...present]
      .filter(([address, rest]) => old.get(address) !== rest)
      .map(([address]) => address),
    ...[...old.keys()].filter((address) => !present.has(address)),
  ]
}
