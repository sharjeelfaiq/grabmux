import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import { hermesRule } from './hermes-rule.js'

export default tseslint.config(
  { ignores: ['node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    rules: {
      ...hermesRule,
      // This code runs in the desktop app, in the Android app and on the website.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'electron*',
                'react*',
                '@react*',
                'expo*',
                'better-sqlite3',
                '**/desktop/**',
                '**/mobile/**',
              ],
              message: 'Shared code must not depend on one of the apps.',
            },
          ],
        },
      ],
    },
  },
)
