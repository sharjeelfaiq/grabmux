import { readFile, writeFile } from 'node:fs/promises'
import type { SecretFiles } from '@shared/backend/session/session-store'

/** Encrypts with a key that Windows keeps for the signed-in Windows user. */
export interface Encryption {
  encrypt: (text: string) => Promise<Buffer>
  decrypt: (data: Buffer) => Promise<string>
}

export const encryptedFiles = ({ encrypt, decrypt }: Encryption): SecretFiles => ({
  write: async (file, text) => writeFile(file, await encrypt(text)),
  read: async (file) => decrypt(await readFile(file)),
})
