import type { ReactNode } from 'react'
import { Bullets } from '@/components/parts'

/**
 * Shows the notes of a release. It knows paragraphs, bullets, bold and code. Everything else,
 * also HTML, stays plain text, so nothing in the notes can run or load anything.
 */
export function Notes({ text }: { text: string }) {
  const blocks: ({ bullets: string[] } | { paragraph: string })[] = []
  for (const line of text.split('\n').map((line) => line.trim())) {
    if (!line) continue
    const bullet = /^[-*] (.+)$/.exec(line)?.[1]
    const last = blocks.at(-1)
    if (bullet === undefined) blocks.push({ paragraph: line.replace(/^#+ /, '') })
    else if (last && 'bullets' in last) last.bullets.push(bullet)
    else blocks.push({ bullets: [bullet] })
  }
  return blocks.map((block, index) =>
    'bullets' in block ? (
      <Bullets key={index}>
        {block.bullets.map((bullet, place) => (
          <li key={place}>{inline(bullet)}</li>
        ))}
      </Bullets>
    ) : (
      <p key={index}>{inline(block.paragraph)}</p>
    ),
  )
}

const inline = (text: string): ReactNode[] =>
  text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
    if (part.startsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>
    return part
  })
