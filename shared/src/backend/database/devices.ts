import { z } from 'zod'
import type { SendDevices } from '@shared/api'
import type { Database } from './database'

const row = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string().nullable(),
  added_at: z.number(),
})

/** The devices that the user has paired with this one. */
export class DeviceStore {
  constructor(private readonly database: Database) {}

  list(): SendDevices {
    return this.rows().map(({ id, name, added_at: addedAt }) => ({ id, name, addedAt }))
  }

  has(id: string): boolean {
    return this.rows().some((one) => one.id === id)
  }

  /** Where the PCs were the last time, the latest one first. */
  addresses(): string[] {
    return this.rows().flatMap(({ address }) => address ?? [])
  }

  /** Adds it, or notes that it was used again. Without an address, it keeps the one it had. */
  use({ id, name, address }: { id: string; name: string; address?: string }): void {
    this.database
      .prepare(
        `INSERT INTO paired_devices (id, name, address, added_at, used_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           name = excluded.name, used_at = excluded.used_at,
           address = COALESCE(excluded.address, paired_devices.address)`,
      )
      .run(id, name, address ?? null, Date.now(), Date.now())
  }

  forget(id: string): void {
    this.database.prepare('DELETE FROM paired_devices WHERE id = ?').run(id)
  }

  private rows() {
    const rows = this.database.prepare('SELECT * FROM paired_devices ORDER BY used_at DESC').all()
    return z.array(row).parse(rows)
  }
}
