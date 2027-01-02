import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import * as fs from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { claimName, copyIn, place, removeLeftCopies } from '../../../src/main/platform/copy-in'
import { newFolder, work } from './drive-stand-in'

vi.mock('node:fs/promises', async (load) => ({ ...(await load<typeof fs>()) }))
afterEach(() => void vi.restoreAllMocks())

const LONG_AGO = new Date(2020, 1, 1)
const ALONE = 0x10000000

function newFile(content: string | Buffer = 'kites', folder = newFolder()): string {
  const file = join(folder, 'source.mp4')
  writeFileSync(file, content)
  return file
}
const into = (folder: string, name = 'Kites') => [folder, name, '.mp4'] as const

describe('copying a file into Drive', () => {
  it('lets nobody read the file before it is complete, and keeps its date', async () => {
    const source = newFile(Buffer.alloc(9 * 1024 * 1024, 'k'))
    utimesSync(source, LONG_AGO, LONG_AGO)
    const folder = newFolder()
    const seen: string[] = []
    const file = await copyIn(source, ...into(folder), undefined, () => {
      const [part = '', ...others] = readdirSync(folder)
      expect(others).toEqual([])
      expect(part).toMatch(/^\.grabmux-[0-9a-f]{8}\.part$/)
      seen.push(readFileSync(join(work, readdirSync(work)[0]!), 'utf8'))
      expect(seen.at(-1)).toBe(join(folder, part))
      expect(() => readFileSync(join(folder, part))).toThrow('EBUSY')
    })
    expect(seen).toHaveLength(3)
    expect(file).toBe(join(folder, 'Kites.mp4'))
    expect(readdirSync(folder)).toEqual(['Kites.mp4'])
    expect(statSync(file)).toMatchObject({ size: 9 * 1024 * 1024, mtime: LONG_AGO })
    expect(readdirSync(work)).toEqual([])
    expect(existsSync(source)).toBe(true)
  })

  it('leaves nothing after a stop, a full drive and a file that is gone', async () => {
    const source = newFile(Buffer.alloc(9 * 1024 * 1024))
    const folder = newFolder()
    const stopper = new AbortController()
    const stop = () => stopper.abort()
    await expect(copyIn(source, ...into(folder), stopper.signal, stop)).rejects.toThrow()
    const full = () => {
      throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' })
    }
    await expect(copyIn(source, ...into(folder), undefined, full)).rejects.toThrow('ENOSPC')
    await expect(copyIn(`${source}x`, ...into(folder))).rejects.toThrow('ENOENT')
    expect(readdirSync(folder)).toEqual([])
    expect(readdirSync(work)).toEqual([])
  })

  it('takes the next free name, also when several come together', async () => {
    const folder = newFolder()
    writeFileSync(join(folder, 'kites.mp4'), 'of the user')
    const files = ['1', '2', '3'].map((content) => newFile(content))
    const saved = await Promise.all(files.map((file) => copyIn(file, ...into(folder))))
    expect(new Set(saved).size).toBe(3)
    expect(readdirSync(folder).sort()).toEqual([
      ...['Kites (2).mp4', 'Kites (3).mp4', 'Kites (4).mp4', 'kites.mp4'],
    ])
    expect(readFileSync(join(folder, 'kites.mp4'), 'utf8')).toBe('of the user')
  })

  it('works where a file has only one name', async () => {
    vi.spyOn(fs, 'link').mockRejectedValue(
      Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' }),
    )
    const folder = newFolder()
    writeFileSync(join(folder, 'Kites.mp4'), 'first')
    const file = await copyIn(newFile('second'), ...into(folder))
    expect(file).toBe(join(folder, 'Kites (2).mp4'))
    expect(readFileSync(file, 'utf8')).toBe('second')
    expect(readdirSync(folder)).toHaveLength(2)
  })
})

describe('what the last time left', () => {
  it('goes at the next start, and nothing else does', async () => {
    const folder = newFolder()
    const put = (name: string, content = '') => {
      writeFileSync(join(folder, name), content)
      return join(folder, name)
    }
    const part = put('.grabmux-0a1b2c3d.part', 'half')
    const others = ['.grabmux-0a1b2c3e.part', 'Kites.mp4', '.grabmux-mine.part'].map((n) => put(n))
    const note = (name: string, text: string) => writeFileSync(join(work, name), text)
    note('copy-0a1b2c3d.txt', part)
    note('copy-0a1b2c3e.txt', others[1]!)
    note('copy-0a1b2c3f.txt', others[2]!)
    note('copy-0a1b2c40.txt', '.grabmux-0a1b2c3e.part')
    note('notes.txt', others[0]!)
    // This drive is not connected now.
    const away = join(folder, 'away', '.grabmux-0a1b2c41.part')
    note('copy-0a1b2c41.txt', away)
    await removeLeftCopies()
    expect(existsSync(part)).toBe(false)
    expect(others.map((file) => existsSync(file))).toEqual([true, true, true])
    expect(readdirSync(work)).toEqual(['copy-0a1b2c41.txt', 'notes.txt'])

    mkdirSync(join(folder, 'away'))
    writeFileSync(away, 'half')
    await removeLeftCopies()
    expect(readdirSync(join(folder, 'away'))).toEqual([])
    expect(readdirSync(work)).toEqual(['notes.txt'])
    rmSync(join(work, 'notes.txt'))
  })

  it('does not touch a copy that begins meanwhile', async () => {
    const folder = newFolder()
    const cleaning = removeLeftCopies()
    const file = await copyIn(newFile(), ...into(folder), undefined, () => void removeLeftCopies())
    await cleaning
    expect(readFileSync(file, 'utf8')).toBe('kites')
  })
})

describe('giving a file its name', () => {
  it('replaces nothing and never makes an empty file', async () => {
    const folder = newFolder()
    const open = vi.spyOn(fs, 'open')
    writeFileSync(join(folder, 'Kites.mp4'), 'first')
    expect(await place(newFile('second', folder), ...into(folder))).toBe(
      join(folder, 'Kites (2).mp4'),
    )
    expect(open).not.toHaveBeenCalled()
    expect(readdirSync(folder)).toEqual(['Kites (2).mp4', 'Kites.mp4'])
  })

  it('keeps only the old name while another program has the file', async () => {
    const folder = newFolder()
    const source = newFile('kites', folder)
    const other = await fs.open(source, fs.constants.O_RDWR | ALONE)
    await expect(place(source, ...into(folder))).rejects.toThrow('EBUSY')
    expect(readdirSync(folder)).toEqual(['source.mp4'])
    await other.close()
    // A virus scanner has it only for a moment.
    const scanner = await fs.open(source, fs.constants.O_RDWR | ALONE)
    setTimeout(() => void scanner.close(), 250)
    await place(source, ...into(folder))
    expect(readdirSync(folder)).toEqual(['Kites.mp4'])
  })

  it('keeps the new name if the old one is gone already', async () => {
    const folder = newFolder()
    const source = newFile('kites', folder)
    const { link } = await vi.importActual<typeof fs>('node:fs/promises')
    vi.spyOn(fs, 'link').mockImplementation(async (from, to) => {
      await link(from, to)
      rmSync(source)
    })
    await place(source, ...into(folder))
    expect(readdirSync(folder)).toEqual(['Kites.mp4'])
  })

  it('also gives one to a file that is only for reading', async () => {
    const folder = newFolder()
    const source = newFile('kites', folder)
    chmodSync(source, 0o444)
    await place(source, ...into(folder))
    expect(readdirSync(folder)).toEqual(['Kites.mp4'])
    chmodSync(join(folder, 'Kites.mp4'), 0o666)
  })

  it('says so when the place is on another drive', async () => {
    const error = Object.assign(new Error('EXDEV: cross-device link'), { code: 'EXDEV' })
    vi.spyOn(fs, 'link').mockRejectedValue(error)
    const source = newFile()
    await expect(place(source, ...into(newFolder()))).rejects.toThrow('EXDEV')
    expect(existsSync(source)).toBe(true)
  })

  it('gives up after a thousand names', async () => {
    const folder = newFolder()
    const taken = Object.assign(new Error('EEXIST'), { code: 'EEXIST' })
    vi.spyOn(fs, 'link').mockRejectedValue(taken)
    vi.spyOn(fs, 'open').mockRejectedValue(taken)
    const source = newFile()
    await expect(place(source, ...into(folder))).rejects.toThrow('Too many files')
    await expect(claimName(source, ...into(folder))).rejects.toThrow('Too many files')
  })
})
