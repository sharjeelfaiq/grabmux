/** A name on the internet, never a number or a computer at home. */
const PUBLIC_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*[a-z0-9]$/i
const AT_HOME = /\.(local|lan|home|internal|intranet|localhost|localdomain|arpa)$/i

/** What the name leads to is checked when it is used, see backend/engines/additions/only-public.ts. */
export function isPublicAddress({ protocol, hostname, port, username, password }: URL): boolean {
  const isName = PUBLIC_HOST.test(hostname) && !AT_HOME.test(hostname)
  return protocol === 'https:' && isName && !port && !username && !password
}
