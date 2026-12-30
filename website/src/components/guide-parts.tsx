import { Fragment, type ReactNode } from 'react'
import { TextLink } from '@/components/parts'
import { FUNCTIONS, type FunctionName, type Since } from '@/lib/functions'
import { wayIn, type NameKey } from '@/lib/names'
import { forNow, hasOn } from '@/lib/site'

/** What stands on a button or a line of the app. tests/content.test.tsx compares it with the apps. */
export const Press = ({ children }: { children: string }) => <strong>{children}</strong>

const joined = (steps: string[]) =>
  steps.map((step, place) => (
    <Fragment key={step}>
      {place > 0 && (place === steps.length - 1 ? ' and then ' : ', ')}
      <Press>{step}</Press>
    </Fragment>
  ))

/** The way to something in the app, such as Options and then Only a part. */
export function To({ name }: { name: NameKey }) {
  const { steps, onPhone } = wayIn(name)
  return (
    <>
      {joined(steps)}
      {onPhone && <> (on a phone: {joined(onPhone)})</>}
    </>
  )
}

/** Something that only one of the two apps can have. */
export const On = ({
  system,
  children,
}: {
  system: 'Windows' | 'Android'
  children: ReactNode
}) => (
  <p>
    <b className="system">{system === 'Windows' ? 'On a PC' : 'On a phone'}</b> {children}
  </p>
)

/** The word for what is not finished yet. */
export function marksOf(name: FunctionName | undefined): string[] {
  const { ticket }: Since = name ? FUNCTIONS[name] : {}
  return [...(ticket ? ['Planned'] : [])]
}

/** Beside a name. "Planned" is seen only while somebody looks at everything, see functions.ts. */
export const Mark = ({ of }: { of: FunctionName | undefined }) =>
  marksOf(of).map((word) => (
    <Fragment key={word}>
      {' '}
      <small className="state">{word}</small>
    </Fragment>
  ))

/** Says it if only one published app has this function so far. */
export const Only = ({ of }: { of: FunctionName }) => forNow(of)

/** Shown once a published version has the function, on any or on one system. */
export function If({
  has,
  on,
  children,
  otherwise = null,
}: {
  has: FunctionName
  on?: 'windows' | 'android'
  children: ReactNode
  otherwise?: ReactNode
}) {
  const isThere = on ? hasOn(on, has) : hasOn('windows', has) || hasOn('android', has)
  return isThere ? children : otherwise
}

/** What a reader has to know, in the calm grey of the apps. */
export const Know = ({ children }: { children: ReactNode }) => (
  <div className="know">{children}</div>
)

/** Near the steps of each guide about saving. */
export const Permission = () => (
  <Know>
    <p>
      <b>Download only videos you own or have permission to save.</b> Copyright and the terms of the
      site still apply. <TextLink href="/docs/videos-you-may-save">Which videos are fine</TextLink>
    </p>
  </Know>
)

/** What has to be copied exactly. The script of the docs adds the button that copies it. */
export const Code = ({ children, isLong }: { children: string; isLong?: boolean }) => (
  <div className="code">
    <pre tabIndex={0} className={isLong ? 'long' : undefined}>
      <code>{children}</code>
    </pre>
  </div>
)

/** A table that can be moved sideways on a narrow screen, also with the keyboard. */
export function Table({
  name,
  head,
  rows,
}: {
  name: string
  head: readonly string[]
  rows: readonly (readonly ReactNode[])[]
}) {
  return (
    <div className="tablebox" role="region" aria-label={name} tabIndex={0}>
      <table>
        <thead>
          <tr>
            {head.map((cell, place) =>
              cell ? (
                <th key={cell} scope="col">
                  {cell}
                </th>
              ) : (
                <td key={place} />
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map(([first, ...cells], row) => (
            <tr key={row}>
              <th scope="row">{first}</th>
              {cells.map((cell, place) => (
                <td key={place}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
