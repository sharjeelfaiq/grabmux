import { expect, it, vi } from 'vitest'
import type { GrabmuxApi, SettingsReply } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { usualLanguages } from '@shared/ui/text/subtitle-choices'

it('keeps every language that was chosen before the first one was saved', async () => {
  let saved = { subtitleLanguages: ['de'] } as SettingsReply
  // The first answer takes longest.
  const setSettings = vi.fn(async (change: Partial<SettingsReply>) => {
    const count = setSettings.mock.calls.length
    await new Promise((resolve) => setTimeout(resolve, 20 / count))
    saved = { ...saved, ...change }
    return saved
  })
  globalThis.grabmux = { setSettings } as unknown as GrabmuxApi
  useAppStore.setState({ settings: saved })
  // All of them were drawn with the old settings.
  const { add, remove } = usualLanguages(saved)
  add('hi')
  add('fr')
  remove('de')
  add('es')
  add('it')
  await vi.waitFor(() => expect(setSettings).toHaveBeenCalledTimes(5))
  await vi.waitFor(() =>
    expect(useAppStore.getState().settings?.subtitleLanguages).toEqual(['hi', 'fr', 'es']),
  )
})
