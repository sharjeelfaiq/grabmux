import '@shared/ui/common/grabmux'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { useListStore } from './list-store'
import { bytesOf } from './list-texts'

/** What is wrong with the save folder for the videos with a tick, or nothing. */
export const useSpaceProblem = create<{ problem: string | null }>((set) => {
  let asked = ''
  let timer: ReturnType<typeof setTimeout> | undefined

  const look = () => {
    const bytes = bytesOf(useListStore.getState())
    const question = `${bytes} ${useAppStore.getState().settings?.saveFolder}`
    if (question === asked) return
    asked = question
    clearTimeout(timer)
    if (!bytes) return set({ problem: null })
    // Only once for many quick ticks.
    timer = setTimeout(() => {
      const answer = grabmux.checkSpace({ bytes }).catch(() => null)
      void answer.then((problem) => question === asked && set({ problem }))
    }, 300)
  }
  useListStore.subscribe(look)
  useAppStore.subscribe(look)
  return { problem: null }
})
