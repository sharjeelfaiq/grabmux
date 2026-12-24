import { create } from 'zustand'

export interface ShownText {
  title: string
  text: string
}

/** A log or a licence, which Grabmux shows itself, because other apps cannot read its files. */
export const useTextStore = create<{ shown: ShownText | null }>(() => ({ shown: null }))

export const showText = (shown: ShownText | null): void => useTextStore.setState({ shown })
