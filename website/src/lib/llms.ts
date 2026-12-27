/**
 * The text file for AI tools (GM-416), in the form of https://llmstxt.org. Its words are those of the
 * finished pages, so it never says something else. The guides and the pages of single messages are left out,
 * because the page Docs leads to them, and to every guide.
 */
const plain = (text: string) =>
  text
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')

const isMain = (address: string) => new URL(address).pathname.split('/').length === 2

/** The pages begin with the start page, whose description stands first. */
export function llmsOf(pages: { address: string; html: string }[], project: string): string {
  const shown = pages
    .filter(({ address }) => isMain(address))
    .map(({ address, html }) => {
      const title = /<title>(.*?)<\/title>/.exec(html)?.[1]
      const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1]
      if (!title || !description) throw new Error(`${address} has no title or no description`)
      return { address, title: plain(title), description: plain(description) }
    })
  const [start] = shown
  if (!start) throw new Error('There is no start page')
  return [
    '# Grabmux',
    '',
    `> ${start.description}`,
    '',
    '## Pages',
    '',
    ...shown.map(({ address, title, description }) => `- [${title}](${address}): ${description}`),
    '',
    '## Project',
    '',
    `- [Grabmux on GitHub](${project}): The source code, every version, and the public list of problems.`,
    '',
  ].join('\n')
}
