import { expect, it } from 'vitest'
import { LongReads } from '../../../src/main/ai/long-reads'

it('answers in time, and gives the next question what was read meanwhile', async () => {
  const reads = new LongReads<string>(20)
  let count = 0
  let finish: (text: string) => void = () => undefined
  const read = () => {
    count++
    return new Promise<string>((done) => (finish = done))
  }
  await expect(reads.ask('a', read)).rejects.toThrow('still reading this video')
  await expect(reads.ask('a', read)).rejects.toThrow('Ask the same again')
  finish('The title')
  expect(await reads.ask('a', read)).toBe('The title')
  expect(count).toBe(1)
  // It was told, so the next question is a new one.
  const again = reads.ask('a', read)
  finish('A new title')
  expect(await again).toBe('A new title')
})

it('passes on why something could not be read, once', async () => {
  const reads = new LongReads<string>(20)
  await expect(reads.ask('a', () => Promise.reject(new Error('Private')))).rejects.toThrow(
    'Private',
  )
  expect(await reads.ask('a', () => Promise.resolve('Now it works'))).toBe('Now it works')
})
