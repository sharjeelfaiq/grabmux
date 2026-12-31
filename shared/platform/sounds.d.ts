import type { DeviceSounds } from '@shared/messages/sounds'

/** The notification sounds of the device, and whether one would be heard now. */
export declare function lookAtSounds(): Promise<DeviceSounds>

/**
 * From now on this one is heard. If the device does not have it, the usual one of Grabmux is. A sound that the user
 * has set in Android itself is replaced only when they have pressed another one in Grabmux.
 */
export declare function applySound(choice: string, isPressed: boolean): Promise<void>
