import engine from '../../modules/grabmux-engine'

export const lookAtSounds = () => engine.lookAtSounds()

export const applySound = (choice: string, isPressed: boolean): Promise<void> =>
  engine.applySound(choice, isPressed)
