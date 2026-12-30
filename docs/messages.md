# How Grabmux answers

For GM-347. Every answer of Grabmux follows these rules, in both apps, in the terminal and for AI apps. The texts for failures are
in `shared/src/facts/problems/failure-texts.ts`. Other answers stand once in `shared/`, or in `desktop/` if only Windows has them.

They follow what the [Nielsen Norman Group](https://www.nngroup.com/articles/error-message-guidelines/) and
[Microsoft](https://learn.microsoft.com/en-us/windows/win32/uxguide/mess-error) advise for messages about problems: name the
problem, its cause and a way out, in familiar words and without blame. The limits for the length are our own.

## For people

| Rule                                                           | Good                                                      | Bad                                |
| -------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------- |
| The title says what happened, in at most 45 characters         | This video is private                                     | Error while reading the video      |
| The message has at most two sentences and 140 characters       | It may be locked or moved. Choose another folder.         | A paragraph about how folders work |
| It says why, if that is known, and what to do next             | The details of this video are gone. Paste its link again. | Paste the link again.              |
| Only what is known is a fact. The rest says "may" or "perhaps" | The sign-in may have expired.                             | The sign-in has expired.           |
| Everyday words. No codes, no names of programs or functions    | Part of Grabmux stopped working twice.                    | FFprobe ended with code 1.         |
| No blame and no jokes                                          | This password was not accepted                            | You typed a wrong password         |
| Nothing was lost: say it, when somebody could think so         | A newer version made this copy, so nothing was changed.   | This copy cannot be opened.        |

The same thing always has the same words:

- "Try again", "Sign in" and "Settings".
- "Not enough space" and "Free some space", never "make room".
- "The file was moved, renamed or deleted."

"Never claim" in AGENTS.md holds here too: no answer says that Grabmux gets past a bot check.

### Longer on purpose

- A warning about the user's account: the age limit, a check of the account, and stories, whose owner may see who opened them.
- The rule "only videos you own or have permission to save", and the notice about it on the first start.

## For programs

- `--json` and the answers for AI apps have one factual sentence, which may use technical words, and the cause where it is known.
- The same case has the same kind everywhere. Kinds, names of fields and exit numbers never change, because scripts of users rely on
  them. If one has to, the old one stays valid too.
- The log keeps what yt-dlp and the other programs say, as it is.
- No answer has a secret, a cookie, the address of a stream or the path of a private folder.
