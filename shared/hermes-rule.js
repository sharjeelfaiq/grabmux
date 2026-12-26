/**
 * Hermes runs the code on a phone and lacks these functions of newer JavaScript. TypeScript and the tests
 * on a PC know them, so only the lint finds them before the emulator does: there, the app closes.
 */
export const hermesRule = {
  'no-restricted-syntax': [
    'error',
    {
      selector:
        'MemberExpression[property.name=/^(toSorted|toReversed|toSpliced|groupBy|fromAsync|withResolvers)$/]',
      message: 'Hermes, which runs this code on a phone, does not have it.',
    },
  ],
}
