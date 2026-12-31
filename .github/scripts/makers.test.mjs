import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

// No text says which tools helped to make Grabmux (GM-571). Its functions for AI apps may be named everywhere.
const root = join(import.meta.dirname, '../..')
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

const TOOL = '(?:AI|Claude|Copilot|ChatGPT|Codex|Cursor|Gemini|Anthropic|OpenAI)'
const SAYS_IT = [
  new RegExp(`^\\W*Co-authored-by:.*\\b${TOOL}\\b`, 'im'),
  new RegExp(`\\bGenerated (?:with|by) \\[?${TOOL}\\b`, 'i'),
  new RegExp(
    `\\b(?:written|built|made|developed|created) (?:with|by) (?:an? |the )?${TOOL}\\b(?! apps?\\b)`,
    'i',
  ),
]
/** A line for itself in a message, or a sentence that goes over the end of a line. */
const saysIt = (text) =>
  SAYS_IT.some((pattern) => pattern.test(text) || pattern.test(text.replace(/\s+/g, ' ')))

test('finds such sentences, and leaves the functions for AI apps alone', () => {
  for (const text of [
    'GM-001 Do something\n\nWhy it is done.\n\nCo-Authored-By: Claude <noreply@example.com>\n',
    'Generated with [Claude Code](https://example.com)',
    'Much of it was written with\nan AI assistant.',
  ]) {
    assert.ok(saysIt(text), text)
  }
  for (const text of [
    'The setup file for Claude Desktop is made with each version.',
    'Searches made by AI apps are counted.',
    'Co-authored-by: Claudette Example <claudette@example.com>',
  ]) {
    assert.ok(!saysIt(text), text)
  }
})

test('no file says that an AI helped to make Grabmux', () => {
  const found = git('ls-files', '--cached', '--others', '--exclude-standard')
    .split('\n')
    .filter((file) => /\.(md|txt|json|ya?ml|html|tsx?|mjs|kts?|cs)$/.test(file))
    // The first quotes what other places want to know about it, and the others are not our words.
    .filter(
      (file) => !/^docs\/launch\/|package-lock\.json$|\/licences\/|makers\.test\.mjs$/.test(file),
    )
    .filter(
      (file) => existsSync(join(root, file)) && saysIt(readFileSync(join(root, file), 'utf8')),
    )
  assert.deepEqual(found, [])
})

test('no new commit names an AI as its author or helper', () => {
  const commits = git('log', '--format=%h %an%n%B%x00', 'origin/main..HEAD').split('\0')
  const found = commits
    .map((commit) => commit.trim())
    .filter((commit) => saysIt(commit) || new RegExp(`^\\w+ ${TOOL}\\b`, 'i').test(commit))
  assert.deepEqual(found, [])
})
