// The part of Node's module that the shared code uses, for paths as Android has them.

export const isAbsolute = (path: string): boolean => path.startsWith('/')

function clean(path: string): string {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (part === '..' && parts.length > 0 && parts.at(-1) !== '..') parts.pop()
    else if (part === '..' && !isAbsolute(path)) parts.push(part)
    else if (part && part !== '.' && part !== '..') parts.push(part)
  }
  return (isAbsolute(path) ? '/' : '') + parts.join('/') || '.'
}

export const join = (...parts: string[]): string => clean(parts.filter(Boolean).join('/'))

/** The app has no current folder, so paths must be complete already. */
export function resolve(path: string): string {
  if (!isAbsolute(path)) throw new Error(`Not a full path: ${path}`)
  return clean(path)
}

export function dirname(path: string): string {
  const end = clean(path).lastIndexOf('/')
  return end > 0 ? clean(path).slice(0, end) : end === 0 ? '/' : '.'
}

export function basename(path: string, ending = ''): string {
  const name = path.replace(/\/+$/, '').split('/').at(-1) ?? ''
  return ending && name !== ending && name.endsWith(ending) ? name.slice(0, -ending.length) : name
}

export function extname(path: string): string {
  const name = basename(path)
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot) : ''
}
