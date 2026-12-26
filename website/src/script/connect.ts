/**
 * The only script of /connect. It hands the code that the camera has read to Grabmux on this phone. A
 * browser never sends what stands behind "#", and this sends nothing either.
 */
const code = location.hash.slice(1)
const button = document.querySelector<HTMLAnchorElement>('a[data-connect]')
if (button && /^[\d.,]{7,70}\/\d{4,5}\/[0-9a-f]{64}$/.test(code)) {
  button.href = `grabmux://connect/${code}`
  for (const part of document.querySelectorAll<HTMLElement>('[data-with-code]')) part.hidden = false
  document.querySelector<HTMLElement>('[data-without-code]')!.hidden = true
}
