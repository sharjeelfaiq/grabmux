import type { keepPrograms, Programs } from '@shared/backend/engines/programs'
import { latestRelease, type Fetch } from '@shared/backend/engines/releases'
import { EngineUpdates } from '@shared/backend/engines/updates'
import { selfTest } from './self-test'
import { sourceOf, UPDATABLE_ENGINES, type EngineStore } from './store'

/** Joins the updates of the programs with the folders where Windows keeps them. */
export const createEngineUpdates = (
  engines: EngineStore,
  programs: ReturnType<typeof keepPrograms>,
  fetch: Fetch,
  /** Window tests bring their own, which have no earlier version. */
  testPrograms?: () => Promise<Programs>,
): EngineUpdates =>
  new EngineUpdates({
    engines: UPDATABLE_ENGINES,
    programs: testPrograms ?? (() => programs.load()),
    newest: (name, channel) => latestRelease(sourceOf(name, channel), fetch),
    install: (name, release) =>
      programs.lookAgainAfter(engines.install(name, release, fetch, selfTest)),
    previousVersions: () => (testPrograms ? Promise.resolve({}) : engines.previousVersions()),
    usePrevious: (name) => programs.lookAgainAfter(engines.usePrevious(name)),
    useStable: () => programs.lookAgainAfter(engines.useStable()),
  })
