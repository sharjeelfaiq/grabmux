import { requireNativeModule, type NativeModule } from 'expo'

/** The button over other apps (GM-577). docs/android/button.md says how to take it out again. */
declare class GrabmuxButton extends NativeModule {
  /** Whether the user has turned it on in Android's settings. */
  isOn(): boolean
  /** Opens the page of Android where that is done. No app can do it by itself. */
  openAccess(): Promise<void>
  /** Gives the access back. */
  turnOff(): Promise<void>
}

export default requireNativeModule<GrabmuxButton>('GrabmuxButton')
