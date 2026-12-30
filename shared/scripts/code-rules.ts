// The rules of check-code.ts, for any files.
import { dirname, join } from 'node:path'
import ts from 'typescript'

/** Where the names in imports lead. Both apps have their own @platform. '@app/' is the website's name for '@shared/'. */
const PLATFORMS = ['desktop/src/main/platform', 'mobile/src/platform']
/** Where '@/' leads, by app. */
const PAGES = ['desktop/src/renderer/src', 'mobile/src', 'website/src']
/** Stand-ins on Android for the modules of Node.js, see mobile/metro.config.js. */
const NODE = 'mobile/src/platform/node'
/** desktop/scripts/run-script.mjs calls it. */
const START = 'main'

export interface SourceFile {
  /** From the top of the repository, with '/'. */
  path: string
  text: string
  tree: ts.SourceFile
}

export const parse = (path: string, text: string): SourceFile => ({
  path,
  text,
  tree: ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true),
})

/** The files that an import may mean. None for a package. */
export function targets(from: string, name: string, known: ReadonlySet<string>): string[] {
  const places = name.startsWith('.')
    ? [join(dirname(from), name)]
    : /^@(shared|app)\//.test(name)
      ? [name.replace(/^@(shared|app)/, 'shared/src')]
      : name.startsWith('@platform/')
        ? PLATFORMS.map((folder) => name.replace('@platform', folder))
        : name.startsWith('node:')
          ? [join(NODE, name.slice(5).replace('/', '-'))]
          : name.startsWith('@/')
            ? PAGES.filter((folder) => folder.split('/')[0] === from.split('/')[0]).map((folder) =>
                name.replace('@', folder),
              )
            : []
  return places.flatMap((place) => {
    const path = place.replaceAll('\\', '/')
    const files = [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`]
    return files.find((file) => known.has(file)) ?? []
  })
}

const hasExport = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node) ?? []).some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)

const isDefault = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node) ?? []).some(({ kind }) => kind === ts.SyntaxKind.DefaultKeyword)

/** What a file offers to others, with the place of each name. Passed-on names are not counted. */
function exportsOf({ tree }: SourceFile): Map<string, ts.Node> {
  const names = new Map<string, ts.Node>()
  for (const statement of tree.statements) {
    if (!hasExport(statement)) continue
    if (isDefault(statement)) names.set('default', statement)
    else if (ts.isVariableStatement(statement)) {
      const add = (name: ts.BindingName): void => {
        if (ts.isIdentifier(name)) names.set(name.text, name)
        else for (const part of name.elements) if (ts.isBindingElement(part)) add(part.name)
      }
      for (const { name } of statement.declarationList.declarations) add(name)
    } else {
      const { name } = statement as ts.Statement & { name?: ts.Node }
      if (name && ts.isIdentifier(name)) names.set(name.text, name)
    }
  }
  return names
}

interface Import {
  from: string
  /** '*' means all of them. */
  name: string
  /** The name under which it is passed on, if the file does only that. */
  passedAs?: string
  /** Only for the types, so it is gone when the app runs. */
  isType?: boolean
}

/** Every name that a file takes from another one. */
export function importsOf({ tree }: SourceFile): Import[] {
  const found: Import[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const from = node.moduleSpecifier.text
      const { name, namedBindings, isTypeOnly = false } = node.importClause ?? {}
      if (name) found.push({ from, name: 'default' })
      if (namedBindings && ts.isNamedImports(namedBindings)) {
        for (const part of namedBindings.elements) {
          const isType = isTypeOnly || part.isTypeOnly
          found.push({ from, name: (part.propertyName ?? part.name).text, isType })
        }
      } else if (namedBindings) found.push({ from, name: '*' })
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const from = (node.moduleSpecifier as ts.StringLiteral).text
      if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const { name, propertyName } of node.exportClause.elements) {
          found.push({ from, name: (propertyName ?? name).text, passedAs: name.text })
        }
      } else found.push({ from, name: '*', passedAs: node.exportClause ? undefined : '*' })
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      found.push({
        from: (node.argument.literal as ts.StringLiteral).text,
        name: '*',
        isType: true,
      })
    } else if (ts.isCallExpression(node)) {
      // A call such as import('./app'), require('./app') or jest.mock('./app').
      const [first] = node.arguments
      if (first && ts.isStringLiteral(first) && /^(\.|@)/.test(first.text)) {
        found.push({ from: first.text, name: '*' })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return found
}

/** The names of each file that another one uses. Follows names that a file only passes on. */
function usedNames(files: SourceFile[]): Map<string, Set<string>> {
  const known = new Set(files.map(({ path }) => path))
  const used = new Map(files.map(({ path }) => [path, new Set<string>()]))
  const imports = files.flatMap((file) =>
    importsOf(file).flatMap((one) =>
      targets(file.path, one.from, known)
        .filter((target) => target !== file.path)
        .map((target) => ({ ...one, by: file.path, target })),
    ),
  )
  let hasChanged = true
  while (hasChanged) {
    hasChanged = false
    for (const { name, passedAs, by, target } of imports) {
      const [names, wanted] = [used.get(target), used.get(by)]
      const passes = passedAs === '*' ? [...(wanted ?? [])] : [name]
      if (!names || (passedAs && passedAs !== '*' && !wanted?.has(passedAs))) continue
      for (const one of passes) {
        if (names.has(one)) continue
        names.add(one)
        hasChanged = true
      }
    }
  }
  return used
}

export const place = ({ path, tree }: SourceFile, position: number): string =>
  `${path}:${tree.getLineAndCharacterOfPosition(position).line + 1}`

/** Follows imports only, so it needs no packages and no types. */
export function findUnused(code: SourceFile[], all: SourceFile[]): string[] {
  const used = usedNames(all)
  return code.flatMap((file) => {
    const names = used.get(file.path)
    return [...exportsOf(file)].flatMap(([name, node]) =>
      name === START || names?.has(name) || names?.has('*')
        ? []
        : `${place(file, node.getStart())} exports ${name}, which no other file uses`,
    )
  })
}

/** The class above it calls it, like React the methods of a component. */
const isOverride = (node: ts.ClassElement) =>
  (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Override) !== 0
const isClassPart = (node: ts.Node) => node.parent !== undefined && ts.isClassLike(node.parent)

/** Methods and properties of classes whose name is written nowhere else. */
export function findUnusedMembers(code: SourceFile[], all: SourceFile[]): string[] {
  const counts = new Map<string, number>()
  const members: { file: SourceFile; name: ts.Identifier | ts.StringLiteral }[] = []
  const checked = new Set(code)
  for (const file of all) {
    const visit = (node: ts.Node): void => {
      if (ts.isIdentifier(node) || ts.isStringLiteral(node)) {
        counts.set(node.text, (counts.get(node.text) ?? 0) + 1)
      }
      if (isClassPart(node) && ts.isClassElement(node) && node.name && checked.has(file)) {
        const { name } = node
        if (!isOverride(node) && (ts.isIdentifier(name) || ts.isStringLiteral(name)))
          members.push({ file, name })
      }
      ts.forEachChild(node, visit)
    }
    visit(file.tree)
  }
  return members.flatMap(({ file, name }) =>
    counts.get(name.text) === 1
      ? `${place(file, name.getStart())} has ${name.text}, which nothing uses`
      : [],
  )
}

interface Token {
  file: SourceFile
  text: string
  position: number
}

const isDrawn = (node: ts.Node): boolean =>
  ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)

/**
 * Without imports, because two files may well need the same things. What a screen draws counts
 * only inside one app, because React for Windows and for Android cannot share it.
 */
function tokensOf(file: SourceFile): Token[] {
  const tokens: Token[] = []
  const [app] = file.path.split('/')
  const visit = (node: ts.Node, drawnBy = ''): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isJSDoc(node)) return
    const parts = node.getChildren(file.tree)
    const drawing = isDrawn(node) ? `${app}:` : drawnBy
    if (parts.length > 0) return parts.forEach((part) => visit(part, drawing))
    const text = node.getText(file.tree).trim()
    if (text) tokens.push({ file, text: drawing + text, position: node.getStart(file.tree) })
  }
  visit(file.tree)
  return tokens
}

/** Finds the longest pieces that are the same word by word, whatever their layout. */
export function findDoubles(code: SourceFile[], size: number): string[] {
  const ids = new Map<string, number>()
  const seen = new Map<string, { tokens: Token[]; index: number }>()
  const found: string[] = []
  for (const file of code) {
    const tokens = tokensOf(file)
    const words = tokens.map(({ text }) => ids.get(text) ?? (ids.set(text, ids.size), ids.size - 1))
    let index = 0
    while (index + size <= tokens.length) {
      const key = words.slice(index, index + size).join(' ')
      const first = seen.get(key)
      if (!first || (first.tokens === tokens && index - first.index < size)) {
        if (!first) seen.set(key, { tokens, index })
        index++
        continue
      }
      let length = size
      while (
        tokens[index + length] &&
        tokens[index + length]?.text === first.tokens[first.index + length]?.text
      ) {
        length++
      }
      const [here, there] = [tokens[index], first.tokens[first.index]]
      if (here && there) {
        const [one, two] = [place(here.file, here.position), place(there.file, there.position)]
        found.push(`${one} has ${length} words in a row that are also at ${two}`)
      }
      index += length
    }
  }
  return found
}
