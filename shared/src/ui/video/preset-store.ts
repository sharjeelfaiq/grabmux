import { MAX_PRESETS, type Preset } from '@shared/facts/video/preset'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { chosenIn, createChoices, toChoices, type Choices } from './choices'
import { firstPresetsMissing, newPresetId, setPresets, TOO_MANY } from './preset-choices'

interface PresetStore extends Choices {
  /** The preset that is being changed in Settings, or a new one that has no name yet. */
  changing: Preset | null
  isNew: boolean
  name: string
  rename: (name: string) => void
  problem: string | null
  open: (preset: Preset) => void
  /** Asks for a name for these choices. */
  openNew: (wish: Omit<Preset, 'id' | 'name'>) => void
  close: () => void
  save: () => Promise<void>
  remove: () => Promise<void>
  /** Adds those of a new installation that were deleted. */
  bringBack: () => Promise<void>
}

const presets = () => useAppStore.getState().settings?.presets ?? []

export const usePresetStore = create<PresetStore>((set, get) => {
  const keep = async (changed: Preset[]) => {
    const problem = await setPresets(changed)
    set(problem ? { problem } : { changing: null })
  }
  const show = (preset: Preset, isNew: boolean) =>
    set({
      ...toChoices(preset),
      ...{ changing: preset, isNew, name: preset.name, problem: null, isChanged: false },
    })
  return {
    ...createChoices(set, get),
    changing: null,
    isNew: false,
    name: '',
    rename: (name) => set({ name, problem: null }),
    problem: null,
    open: (preset) => show(preset, false),
    openNew: (wish) => show({ ...wish, id: newPresetId(), name: '' }, true),
    close: () => set({ changing: null }),
    save: async () => {
      const { changing, name, isChanged, isNew } = get()
      if (!changing) return
      // A file type that nobody chose stays the one from Settings.
      const quality = isChanged ? chosenIn(get()).quality : changing.quality
      const isSame = ({ id }: Preset) => id === changing.id
      const taken = presets().some(
        (one) => !isSame(one) && one.name.toLowerCase() === name.trim().toLowerCase(),
      )
      if (taken) return set({ problem: 'Another preset has this name.' })
      const saved = { ...changing, name: name.trim(), quality }
      if (isNew && presets().length >= MAX_PRESETS) return set({ problem: TOO_MANY })
      await keep(
        isNew ? [...presets(), saved] : presets().map((one) => (isSame(one) ? saved : one)),
      )
    },
    remove: () => keep(presets().filter(({ id }) => id !== get().changing?.id)),
    bringBack: () => keep([...firstPresetsMissing(presets()), ...presets()].slice(0, MAX_PRESETS)),
  }
})
