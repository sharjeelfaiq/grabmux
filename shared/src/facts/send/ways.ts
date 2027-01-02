/** Every way that two phones may take. If one of them turns out to be no good, one word here switches it off. */
export const WAYS = {
  /** A network of its own at 5 GHz, and at 2.4 GHz where the other one is not possible. */
  fast: true,
  slow: true,
  /** The Wi-Fi that both phones are in. */
  sameWifi: true,
  /** On a phone, sending goes on behind other apps and with a dark screen. Otherwise the screen stays on. */
  darkScreen: true,
}
