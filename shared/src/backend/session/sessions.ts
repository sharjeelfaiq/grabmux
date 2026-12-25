import { join } from 'node:path'
import { SITE_IDS, type Site } from '@shared/sites'
import { SessionStore, type SecretFiles } from './session-store'

/** The optional sign-ins, one for each site and never mixed. */
export class Sessions {
  private readonly stores: Map<Site, SessionStore>

  constructor(folder: string, secrets: SecretFiles) {
    this.stores = new Map(
      SITE_IDS.map((site) => [
        site,
        new SessionStore(join(folder, `${site}-session`), secrets, site),
      ]),
    )
  }

  of(site: Site): SessionStore {
    return this.stores.get(site)!
  }

  /** The sites with a saved sign-in. */
  async saved(): Promise<Site[]> {
    const found = await Promise.all(
      SITE_IDS.map(async (site) => ((await this.of(site).isSaved()) ? [site] : [])),
    )
    return found.flat()
  }

  /** Removes readable copies that a crash may have left behind. */
  async cleanUp(): Promise<void> {
    await Promise.all(SITE_IDS.map((site) => this.of(site).cleanUp()))
  }
}
