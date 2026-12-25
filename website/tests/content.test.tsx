import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { FAILURES } from '@app/failures'
import { Notes } from '@/components/notes'
import { ANSWERS } from '@/content/problems'
import { ADDRESS, FEEDBACK_PAGE, PROJECT } from '@/lib/site'
import { HELP_PAGE } from '@app/app-info'

test('has an answer for each message of the app, and for nothing else', () => {
  expect(Object.keys(ANSWERS).sort()).toEqual(Object.keys(FAILURES).sort())
  for (const { steps, meaning } of Object.values(ANSWERS)) {
    expect(steps.length).toBeGreaterThan(0)
    expect(meaning).not.toBe('')
  }
})

test('never promises to avoid the bot check', () => {
  const text = JSON.stringify(ANSWERS['bot-check'])
  expect(text).toContain('Grabmux cannot prevent it')
  expect(text).toContain('It does not always get past the check')
  expect(text).toContain('may ban an account')
})

test("takes the project's address from the app", () => {
  expect(PROJECT).toBe('https://github.com/sharjeelfaiq/grabmux')
  expect(FEEDBACK_PAGE.startsWith(PROJECT)).toBe(true)
  expect(HELP_PAGE).toBe(`${ADDRESS}/help`)
})

const textIn = (folder: string) =>
  readdirSync(path.join(import.meta.dirname, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(path.join(import.meta.dirname, folder, file), 'utf8'))
    .join('\n')
    .replace(/\s+/g, ' ')

test('names buttons and headings in quotes as the app does', () => {
  const windows = [
    'Apps',
    'Installed apps',
    'More info',
    'Run anyway',
    'Uninstall',
    'Windows protected your PC',
  ]
  const app = textIn('../../src')
  const website = textIn('../src/app') + textIn('../src/content')
  const names = new Set([...website.matchAll(/“([^”]+)”/g)].map(([, name]) => name!))
  expect(names.size).toBeGreaterThan(20)
  const unknown = [...names].filter((name) => !windows.includes(name) && !app.includes(name))
  expect(unknown).toEqual([])
})

test('shows release notes as text and runs nothing in them', () => {
  const text = '- **Bold** and `code`\n- <script>alert(1)</script>\n\n[x](javascript:alert(1))'
  expect(renderToStaticMarkup(<Notes text={text} />)).toBe(
    '<ul class="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">' +
      '<li><strong class="font-semibold">Bold</strong> and <code>code</code></li>' +
      '<li>&lt;script&gt;alert(1)&lt;/script&gt;</li></ul><p>[x](javascript:alert(1))</p>',
  )
})
