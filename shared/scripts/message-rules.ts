// The rule of check-code.ts for what the screens and the backend say to each other.
import ts from 'typescript'
import { place, type SourceFile } from './code-rules.ts'

/** All strings of a file, and the names that it asks of "grabmux", the way to the backend. */
function saidBy({ tree }: SourceFile): Set<string> {
  const said = new Set<string>()
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node)) said.add(node.text)
    if (ts.isPropertyAccessExpression(node) && /\bgrabmux$/.test(node.expression.getText(tree))) {
      said.add(node.name.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return said
}

/** The keys of all objects in a file, with their places. */
function keysOf({ tree }: SourceFile): [string, ts.Node][] {
  const keys: [string, ts.Node][] = []
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) && !ts.isComputedPropertyName(node.name)) {
      keys.push([node.name.text, node])
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return keys
}

/** Requests without a function in client.ts, and functions there that no screen calls. */
export function findUnsent(
  messages: SourceFile[],
  client: SourceFile,
  screens: SourceFile[],
): string[] {
  const asked = saidBy(client)
  const called = new Set(screens.flatMap((file) => [...saidBy(file)]))
  return [
    ...messages.flatMap((file) =>
      keysOf(file).flatMap(([name, node]) =>
        // Only requests have such a name, like 'queue:add'.
        !/^[\w-]+:[\w-]+$/.test(name) || asked.has(name)
          ? []
          : `${place(file, node.getStart())} has the request ${name}, which ${client.path} does not send`,
      ),
    ),
    ...keysOf(client).flatMap(([name, node]) =>
      called.has(name)
        ? []
        : `${place(client, node.getStart())} offers ${name}, which no screen uses`,
    ),
  ]
}
