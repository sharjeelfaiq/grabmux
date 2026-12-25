const LATER = `
import runpy, sys, time
time.sleep(float(sys.argv[1]))
sys.argv = sys.argv[2:]
runpy.run_path(sys.argv[0], run_name='__main__')
`

/** Starts yt-dlp a while later, so that a test can do something before the details are there. */
export const startLater = (seconds: number, leadingArgs: readonly string[]) => [
  '-c',
  LATER,
  `${seconds}`,
  ...leadingArgs,
]
