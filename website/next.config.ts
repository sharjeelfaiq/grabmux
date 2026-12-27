import path from 'node:path'
import type { NextConfig } from 'next'

const config: NextConfig = {
  // Every page is a finished file. Nothing runs on a server.
  output: 'export',
  // Next.js would write an AGENTS.md of its own here. All rules are in the one at the top.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    // Facts such as the error titles come from the app's own files, one folder up.
    root: path.join(import.meta.dirname, '..'),
  },
}
export default config
