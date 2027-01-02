// What the user reads when sending does not work. Each device can have either role, so it is only "the
// other device" here.

/** Shown to the user. */
export class Problem extends Error {}

export const PROBLEMS = {
  notACode: 'Grabmux cannot read this code. Update Grabmux on both devices, then read a new one.',
  notFound:
    'The other device does not answer. Use the same Wi-Fi on both, and allow Grabmux in the firewall of a PC.',
  busy: 'The other device is connected with a third one. Close sending there and open it again.',
  otherVersion: 'Update Grabmux on both devices, then they understand each other again.',
  notPaired: 'The devices were not paired.',
  refused:
    'The other device does not answer this one any more. Open sending on both devices again.',
  lost: 'The connection was lost. Open sending on both devices again.',
  gone: 'The other device is gone. Open Grabmux on both and try again.',
  notWanted: 'The other device did not take it.',
  stopped: 'The other device has stopped.',
  fullThere:
    'Not enough space on the other device. Free some space there, then send the rest again.',
  fullHere: 'Not enough space on this device. Free some space, then try again.',
  tooMany:
    'Another device tried to connect three times. If that was not you, close this and try again later.',
  notOpen: 'Grabmux could not open the way for the other device. Start Grabmux again.',
}

/** Why a phone could not make a network of its own, or join the one of another phone. */
export const NO_LINK = {
  off: 'Wi-Fi is off. Switch it on, then try again.',
  refused:
    "Grabmux may not use nearby devices. Allow it in Android's settings, or use the same Wi-Fi on both phones.",
  /** Before Android 13, the permission has another name. */
  refusedBefore:
    "A direct link needs the exact location. Allow it in Android's settings, or use the same Wi-Fi on both phones.",
  missing: 'This phone cannot make a direct link. Use the same Wi-Fi on both phones.',
  busy: 'Casting the screen or the hotspot may be in the way. Switch it off, then try again.',
  /** Older versions of Android do nothing about it while the user is in another app. */
  away: 'Open Grabmux on both phones to go on.',
  far: 'The other phone was not found. Hold both phones close together, then read the code again.',
  failed: 'The direct link did not work. Use the same Wi-Fi on both phones, then try again.',
}

/** Why a direct link is slower than it could be. */
export const LINK_NOTES = {
  slow: 'Only 2.4 GHz works here, so this takes longer.',
  shared: 'This phone is also in a 2.4 GHz Wi-Fi. That can make sending slower.',
}

/** On the device that shows the code. */
export const NO_NETWORK = {
  pc: 'This PC is in no home network. Connect it to the same network as the phone.',
  phone: 'This phone is in no Wi-Fi. Connect both phones to the same one, then try again.',
}
