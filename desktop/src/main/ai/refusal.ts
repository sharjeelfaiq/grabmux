/** Says why not, in words that the AI app can pass on to the user. */
export class Refusal extends Error {
  constructor(
    message: string,
    /** A short word for programs, which never changes. docs/ai-apps.md lists them. */
    readonly kind: string,
  ) {
    super(message)
  }
}
