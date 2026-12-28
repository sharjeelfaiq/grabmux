import { createHash, generateKeyPairSync, randomBytes, sign, X509Certificate } from 'node:crypto'
import { z } from 'zod'
import type { SecretFiles } from '@shared/backend/sign-in/session-store'

// The certificate only carries the key of this PC. Nobody signs it but the PC itself, because a phone
// knows it by its fingerprint. The encryption is that of TLS.

const identitySchema = z.object({ key: z.string(), cert: z.string() })
export type Identity = z.infer<typeof identitySchema>

/** One value in DER, the notation of certificates: its kind, its length and its content. */
function der(kind: number, ...parts: Buffer[]): Buffer {
  const content = Buffer.concat(parts)
  const { length } = content
  const size =
    length < 0x80 ? [length] : length < 0x100 ? [0x81, length] : [0x82, length >> 8, length & 0xff]
  return Buffer.concat([Buffer.from([kind, ...size]), content])
}
const list = (...parts: Buffer[]) => der(0x30, ...parts)
const hex = (text: string) => Buffer.from(text, 'hex')
const text = (kind: number, value: string) => der(kind, Buffer.from(value, 'latin1'))
const ECDSA_WITH_SHA256 = list(der(0x06, hex('2a8648ce3d040302')))
const COMMON_NAME = der(0x06, hex('550403'))
const VERSION_3 = der(0xa0, der(0x02, hex('02')))

/** A key on the curve P-256 with its certificate. */
export function newIdentity(): Identity {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const name = list(der(0x31, list(COMMON_NAME, text(0x0c, 'Grabmux'))))
  const number = randomBytes(15)
  const content = list(
    VERSION_3,
    der(0x02, Buffer.concat([Buffer.from([0x01]), number])),
    ECDSA_WITH_SHA256,
    name,
    list(text(0x17, '260101000000Z'), text(0x18, '99991231235959Z')),
    name,
    publicKey.export({ type: 'spki', format: 'der' }),
  )
  const signature = Buffer.concat([Buffer.from([0]), sign('sha256', content, privateKey)])
  const raw = list(content, ECDSA_WITH_SHA256, der(0x03, signature))
  return {
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
    cert: new X509Certificate(raw).toString(),
  }
}

export const fingerprintOf = (raw: Buffer): string => createHash('sha256').update(raw).digest('hex')

/** The same one each time, encrypted by Windows. Without it, phones have to be paired again. */
export async function loadIdentity(secrets: SecretFiles, file: string): Promise<Identity> {
  try {
    return identitySchema.parse(JSON.parse(await secrets.read(file)))
  } catch {
    const identity = newIdentity()
    await secrets.write(file, JSON.stringify(identity))
    return identity
  }
}
