import { requireNativeModule, type NativeModule } from 'expo'

/** An app that the button can stand over, if it is on this phone. */
interface OtherApp {
  id: string
  name: string
  isPicked: boolean
}

/** The button over other apps (GM-577). docs/android/button.md says how to take it out again. */
declare class GrabmuxButton extends NativeModule {
  /** Whether the user has turned it on in Android's settings. */
  isOn(): boolean
  apps(): OtherApp[]
  pick(id: string, isPicked: boolean): void
  /** Opens the page of Android where it is turned on. No app can do that by itself. */
  openAccess(): Promise<void>
  /** Gives the access back. False if Android has to do it, because the button does not run. */
  turnOff(): Promise<boolean>
}

export default requireNativeModule<GrabmuxButton>('GrabmuxButton')
