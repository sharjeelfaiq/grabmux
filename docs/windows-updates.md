# The signature of a Windows version

Installed copies of Grabmux for Windows look for new versions on GitHub. The checksum there shows only that the file
arrived whole. Whoever could change the page of the releases could change the checksum too. So the owner also signs each
version on their own PC, with a key that GitHub never has. Grabmux knows the public part of that key, and installs an
update only if the signature fits its number and its file. This has nothing to do with the certificate for Windows
([maintenance.md](maintenance.md#signing)): the warning at the first installation stays.

Until the keys are made, `desktop/update-keys.json` is empty, and Grabmux installs updates as before.

## Make the keys once

Only the owner does this, in PowerShell or the Windows Terminal:

1. In the folder `desktop` of the repository: `npm run make-update-keys`. Choose two passwords. Nothing shows while you
   type.
2. The folder `grabmux-update-keys` in your user folder now has two files. Copy `first.pem` to two safe places, like the
   key of the Android app. Copy `spare.pem` to another place, and delete it on this PC.
3. Keep the passwords apart from the files, for example in a password manager.
4. `desktop/update-keys.json` has changed. It has only the public parts. Bring it to `main` with a pull request.

Nobody else ever needs these files or passwords: not GitHub, not a helper, and no program except the command below.

The first version with the keys still arrives in the old way, because the copies before it do not know them. Say this in
its release notes. From the next one on, the signature is needed.

## Sign each version

After "Make a release" has made the draft, whose title ends with "NOT SIGNED YET":

1. In `desktop`: `npm run sign-release -- 1.7.0`, with the number of the draft. It needs the GitHub program `gh`, signed
   in to your account.
2. It downloads the installer and stops unless GitHub's own proof says that `release.yml` made it from the tagged commit,
   and that commit is on `main`.
3. It shows the number, the commit and the checksum. Look whether this is the version that you want. Then type the
   password.
4. It puts the signature into `latest.yml`, corrects `SHA256SUMS.txt`, and takes "NOT SIGNED YET" out of the title.
   Now the draft can be published.

A published version without a signature harms nobody, but no installed copy takes it. It can no longer be changed, so
make a new version with a higher number.

## If something happens to a key

- **The first key is lost:** sign with `npm run sign-release -- 1.7.0 <file of the spare key>`. Installed copies know it
  already. In the same version, change `desktop/update-keys.json`: the spare key becomes the first, and a new one the
  spare. The test in `update-signature.test.ts` wants two different keys.
- **The first key was stolen:** the same, at once. Copies that have that version no longer accept the stolen key. Then go
  on with [the first hour](maintenance.md#the-first-hour-after-a-theft).
- **Both are lost:** installed copies can no longer update themselves. People have to download the next version from
  https://grabmux.app, and [notice.json](maintenance.md#tell-everyone-about-a-problem) can tell them.

## Later: electron-builder 27

electron-builder 27 and electron-updater 7 bring such a signature themselves. On 12/27/2026 they were still test versions.
When they are final, and before changing to them:

1. Read their [guide for the change](https://www.electron.build/docs/migration/v27-breaking-changes/). They refuse
   Windows updates without a signature unless they are set up for them.
2. Compare their check with `desktop/src/main/app/update-signature.ts`: number and file signed together, two keys, and never
   an older version. Keep ours if one of these is missing.
3. Copies that only know our signature have to find it in the first versions after the change too. So sign in both ways
   until the page of downloads shows that hardly anyone has an older version.

## How it is made and tested

| What                                                         | Where                                                    |
| ------------------------------------------------------------ | -------------------------------------------------------- |
| The check in the app                                         | `desktop/src/main/app/update-signature.ts`               |
| The commands of the owner                                    | `desktop/scripts/make-update-keys.ts`, `sign-release.ts` |
| No, wrong, foreign or old signature, changed file, spare key | `desktop/tests/unit/app/update-signature.test.ts`        |
| Locked keys, and signing of the right file only              | `desktop/tests/unit/app/update-keys.test.ts`             |
| The window, with and without the right signature             | `desktop/tests/window/app-update.spec.ts`                |
| The installed app, with keys made for the test               | `desktop/tests/installer/installer.spec.ts`              |
| Updates from every published version                         | `desktop/tests/installer/updates.spec.ts`                |
