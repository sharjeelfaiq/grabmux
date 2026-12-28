import { useState } from 'react'
import { findUntested, UNTESTED_SEARCH } from '@shared/ui/search/untested-search'
import { Row } from '@/components/rows'
import { TextField } from '@/components/ui/text-field'

/** Finds a site that yt-dlp knows and nobody tested. */
export function UntestedSearch() {
  const [words, setWords] = useState('')
  const found = findUntested(words)
  const { title, text, label, placeholder } = UNTESTED_SEARCH
  return (
    <Row name={title}>
      <p>{text}</p>
      <TextField
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={words}
        maxLength={100}
        onChange={({ target }) => setWords(target.value)}
        className="mt-2 h-9.5 w-full max-w-80"
      />
      <div role="status" className="mt-2">
        {found && (
          <>
            <p className="text-muted-foreground">{found.note}</p>
            {found.names.length > 0 && <p className="wrap-anywhere">{found.names.join(', ')}</p>}
          </>
        )}
      </div>
    </Row>
  )
}
