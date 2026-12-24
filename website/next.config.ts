import path from 'node:path'
import type { NextConfig } from 'next'

const config: NextConfig = {
  // Every page is a finished file. Nothing runs on a server.
  output: 'export',
  turbopack: {
    // Facts such as the error titles come from the app's own files, one folder up.
    root: path.join(import.meta.dirname, '..'),
  },
}
export default config
