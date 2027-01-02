import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { placeFiles } from '@shared/backend/files/place-files'

let root: string
let folder: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-place-'))
  folder = join(root, 'Videos')
  mkdirSync(folder)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const coming = (name: string, content = name) => {
  const path = join(root, `coming-${readdirSync(root).length}`)
  writeFileSync(path, content)
  return { path, name, title: `Title of ${name}` }
}

it('gives each file its name in the folder, and never replaces one', async () => {
  writeFileSync(join(folder, 'Kites.mp4'), 'already here')
  const files = [coming('Kites.mp4', 'new'), coming('Boats.part.one.mp3'), coming('....jpg')]
  const placed: { title: string; file: string }[] = []
  await placeFiles(files, folder, placed)
  expect(placed).toEqual([
    { title: 'Title of Kites.mp4', file: join(folder, 'Kites (2).mp4') },
    { title: 'Title of Boats.part.one.mp3', file: join(folder, 'Boats.part.one.mp3') },
    { title: 'Title of ....jpg', file: join(folder, 'Video.jpg') },
  ])
  expect(readFileSync(join(folder, 'Kites.mp4'), 'utf8')).toBe('already here')
  expect(readFileSync(join(folder, 'Kites (2).mp4'), 'utf8')).toBe('new')
  expect(files.some(({ path }) => existsSync(path))).toBe(false)
})

it('makes a name usable that Windows would refuse or that is too long', async () => {
  const placed: { title: string; file: string }[] = []
  await placeFiles([coming('con.mp4'), coming(`${'K'.repeat(250)}.mp4`)], folder, placed)
  const names = readdirSync(folder).sort()
  expect(names).toHaveLength(2)
  expect(names).toContain('_con.mp4')
  expect(names.find((name) => name.startsWith('K'))).toMatch(/^K+\.mp4$/)
})

it('says which files are there already when one of them fails', async () => {
  const files = [coming('One.mp4'), coming('Two.mp4'), coming('Three.mp4')]
  rmSync(files[1]!.path)
  const placed: { title: string; file: string }[] = []
  await expect(placeFiles(files, folder, placed)).rejects.toThrow('ENOENT')
  expect(placed).toEqual([{ title: 'Title of One.mp4', file: join(folder, 'One.mp4') }])
  expect(readdirSync(folder)).toEqual(['One.mp4'])
  expect(existsSync(files[2]!.path)).toBe(true)
})
