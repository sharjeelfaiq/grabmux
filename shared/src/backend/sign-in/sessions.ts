import { join } from 'node:path'
import { SIGN_IN_SITES, type SignInSite } from '@shared/facts/sites/sites'
import { SessionStore, type SecretFiles } from './session-store'

/** The optional sign-ins, one for each site and never mixed. */
export class Sessions {
  private readonly stores: Map<SignInSite, SessionStore>

  constructor(folder: string, secrets: SecretFiles) {
    this.stores = new Map(
      SIGN_IN_SITES.map((site) => [
        site,
        new SessionStore(join(folder, `${site}-session`), secrets, site),
      ]),
    )
  }

  of(site: SignInSite): SessionStore {
    return this.stores.get(site)!
  }

  /** The sites with a saved sign-in. */
  async saved(): Promise<SignInSite[]> {
    const found = await Promise.all(
      SIGN_IN_SITES.map(async (site) => ((await this.of(site).isSaved()) ? [site] : [])),
    )
    return found.flat()
  }

  /** Removes readable copies that a crash may have left behind. */
  async cleanUp(): Promise<void> {
    await Promise.all(SIGN_IN_SITES.map((site) => this.of(site).cleanUp()))
  }
}
