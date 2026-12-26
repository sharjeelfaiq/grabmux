import { getCACertificates } from 'node:tls'

let known: string[] | undefined

/** Those of Windows too, because some offices and schools have one of their own. */
export const certificates = (): string[] =>
  (known ??= [...getCACertificates('default'), ...getCACertificates('system')])
