import { shell, until } from './phone.mjs'

const FOLDER = '/storage/emulated/0/Download/Grabmux'

/**
 * Tells Android that a saved video was changed from here. It keeps a list with the size of each file, and Grabmux offers
 * a file with the size that is in there.
 */
export async function listAgain(name) {
  const size = Number(shell(`stat -c %s '${FOLDER}/${name}'`))
  const address = encodeURI(`file://${FOLDER}/${name}`).replace(/[[\]]/g, encodeURIComponent)
  shell(`am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d '${address}'`)
  // Newer versions of Android also take it without a broadcast, which can wait for a while.
  shell(
    `content call --uri content://media --method scan_file --arg '${FOLDER}/${name}' 2>&1 || true`,
  )
  const list = () =>
    shell('content query --uri content://media/external/file --projection _size:_display_name')
  const isListed = () =>
    list()
      .split(/\r?\n/)
      .some((row) => row.includes(`_size=${size},`) && row.endsWith(`_display_name=${name}`))
  await until(isListed, `Android lists ${name} with ${size} bytes`)
}
