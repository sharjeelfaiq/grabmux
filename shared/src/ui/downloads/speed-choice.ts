import type { Settings } from '@shared/api'
import { readSpeedLimit } from '@shared/facts/downloads/speed-limit'
import { useAppStore } from '@shared/ui/app/app-store'

export const SPEED = {
  name: 'Speed limit',
  label: 'Speed limit, in MB per second',
  unit: 'MB per second',
  none: 'No limit',
  note: 'Leaves room for calls and games at home. An empty field means no limit. A new limit counts from the next download on, and you can take it away while a video is downloaded. Recordings of live streams are never slowed down.',
  problem: 'Write a number from 0.1 to 1000, or leave the field empty for no limit.',
}

export const PIECES = {
  name: 'Load several pieces at once',
  note: 'Some sites, such as Twitch, send a video in many small pieces. Grabmux then downloads up to 4 of them at once, which is faster. It goes back to one if the site does not like that, and with a speed limit.',
}

export const startOf = ({ speedLimit }: Settings): string => `${speedLimit ?? ''}`

/** Keeps every speed that makes sense, while the user types. */
export function typeSpeed(text: string): void {
  const speed = readSpeedLimit(text)
  if (speed !== undefined) void useAppStore.getState().setSpeedLimit(speed)
}
