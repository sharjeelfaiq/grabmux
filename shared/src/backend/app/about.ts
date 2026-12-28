import type { About, LicenceName } from '@shared/api'
import { SYSTEM } from '@platform/system'
import type { BackendOptions } from '@shared/backend/options'

/** Works also when a program is missing. Then it says what came with the app. */
export async function describeApp({
  programs: loadPrograms,
  version,
  engines,
}: Pick<BackendOptions, 'programs' | 'version' | 'engines'>): Promise<About> {
  const programs = await loadPrograms().catch(() => undefined)
  return {
    version,
    programs: engines.map(({ name, title, version, licence, program }) => ({
      name,
      title,
      version: (program && programs?.[program].version) ?? version,
      licence,
    })),
  }
}

/** Answers with a problem or null. */
export async function openLicence(
  { licenceFiles, openFile }: Pick<BackendOptions, 'licenceFiles' | 'openFile'>,
  name: LicenceName,
): Promise<string | null> {
  const file = licenceFiles[name]
  const problem = !file || (await openFile(file))
  return problem ? `${SYSTEM} could not open this text. Install Grabmux again to repair it.` : null
}
