import engine from '../../../modules/grabmux-engine'

// The part of Node's module that the shared code uses. Metro puts this file in its place.

class FileError extends Error {
  constructor(
    readonly code: string,
    action: string,
    path: string,
  ) {
    super(`${code}: ${action} '${path}'`)
  }
}

/** Android names the reason in its message, like "(No such file or directory)". */
const REASONS: [string, RegExp][] = [
  ['ENOENT', /ENOENT|No such file/],
  ['ENOSPC', /ENOSPC|No space left/],
  ['EACCES', /EACCES|EPERM|Permission denied|not permitted/],
  ['EXDEV', /EXDEV/],
]

async function explain<T>(action: string, path: string, work: Promise<T>): Promise<T> {
  try {
    return await work
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error)
    const code = REASONS.find(([, pattern]) => pattern.test(text))?.[0] ?? 'EIO'
    throw new FileError(code, action, path)
  }
}

export async function stat(path: string) {
  const found = await explain('stat', path, engine.stat(path))
  if (!found) throw new FileError('ENOENT', 'stat', path)
  return {
    size: found.size,
    mtimeMs: found.changedAt,
    isFile: () => found.isFile,
    isDirectory: () => found.isFolder,
  }
}

export const readdir = (path: string): Promise<string[]> =>
  explain('scandir', path, engine.list(path))

export const readFile = (path: string, _encoding: 'utf8'): Promise<string> =>
  explain('open', path, engine.readText(path))

export async function writeFile(
  path: string,
  text: string,
  options: { flag?: 'wx' } = {},
): Promise<void> {
  if (options.flag === 'wx' && (await engine.stat(path))) {
    throw new FileError('EEXIST', 'open', path)
  }
  await explain('open', path, engine.writeText(path, text, false))
}

export async function rm(
  path: string,
  options: { force?: boolean; recursive?: boolean } = {},
): Promise<void> {
  if (!(await engine.stat(path))) {
    if (options.force) return
    throw new FileError('ENOENT', 'rm', path)
  }
  await explain('rm', path, engine.remove(path))
}

export const mkdir = (path: string, _options: { recursive: true }): Promise<void> =>
  explain('mkdir', path, engine.makeFolder(path))

export async function mkdtemp(start: string): Promise<string> {
  const path = `${start}${engine.newId().slice(0, 8)}`
  await explain('mkdtemp', path, engine.makeFolder(path))
  return path
}

export const rename = (from: string, to: string): Promise<void> =>
  explain('rename', from, engine.move(from, to))

export const truncate = (path: string, bytes: number): Promise<void> =>
  explain('truncate', path, engine.cut(path, bytes))

export const statfs = async (path: string) => ({
  bavail: await explain('statfs', path, engine.freeBytes(path)),
  bsize: 1,
})
