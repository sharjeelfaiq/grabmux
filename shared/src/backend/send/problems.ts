// What the user reads when sending does not work.

export const ON_PHONE = {
  notACode: 'This is no code of Grabmux. Open sending on the PC and read its code again.',
  notFound:
    'The PC does not answer. Both devices need the same home network, and Windows must allow Grabmux in private networks. Guest networks often keep devices apart.',
  busy: 'The PC is connected with another device. Close sending there and open it again.',
  otherVersion: 'Update Grabmux on both devices, then they understand each other again.',
  notPaired: 'The devices were not paired.',
  refused: 'The PC does not answer this phone any more. Open sending on both devices again.',
  gone: 'The connection was lost. Open sending on both devices again.',
  notWanted: 'The PC did not take it.',
  pcFull: 'The drive of the PC is full. Make room there and send the rest again.',
  noRoom: 'The phone has no room for this. Make room and try again.',
}

export const ON_PC = {
  tooMany:
    'Another device tried to connect three times. If that was not you, close this and try again later.',
  noNetwork: 'This PC is in no home network. Connect it to the same network as the phone.',
  noRoom: 'The drive of the save folder is full. Make room and send the rest again.',
  gone: 'The phone is gone. Open Grabmux on both devices and try again.',
  notWanted: 'The phone did not take it.',
  stopped: 'The phone has stopped.',
  notOpen: 'Grabmux could not open the way for the phone. Start Grabmux again.',
}
