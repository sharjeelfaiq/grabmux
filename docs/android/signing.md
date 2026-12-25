# The signing key of the Android app

Android accepts a new version of an app only when it has the same signature as the installed one.
So the key that signs the first published version signs all later ones too.

**Only the owner makes this key, keeps it and copies it.** If it is lost, nobody can update the
installed apps: people would have to remove Grabmux and install another app. If somebody else gets
it, they can make apps that phones accept as Grabmux. The key costs nothing and needs no account.

The test app (`Grabmux Test`) does not use this key.

## Make the key, once

This takes about ten minutes on the Windows PC. Git Bash came with Git.

1. Open the folder of the grabmux repository, right-click an empty place and choose
   **Open Git Bash here**.
2. Run this. It also works before the Android app is on `main`:

   ```bash
   git fetch origin
   git show origin/android:mobile/scripts/release/make-key.sh > ~/make-key.sh
   bash ~/make-key.sh
   ```

   Later, when it is there, `bash mobile/scripts/release/make-key.sh` is enough.

3. Choose a password of at least 12 characters and type it twice. Nothing shows while you type.
   Save it in your password manager.
4. The folder `grabmux-key` opens with:

   ```bash
   explorer "$(cygpath -w ~/grabmux-key)"
   ```

5. Copy `grabmux-release.p12` to **two safe places**, for example a USB stick and a private cloud
   folder. Never put it into the repository, a chat or an email.

## Give it to GitHub, once

GitHub signs each release with it. Only the workflow can read it there, and nobody can see it again,
also not the owner. That is why the two copies matter.

1. Open the repository on GitHub, then **Settings**, **Secrets and variables**, **Actions**.
2. Choose **New repository secret**. Name: `ANDROID_KEY`. Secret: the whole text of the file
   `ANDROID_KEY.txt`. Choose **Add secret**.
3. Do the same with the name `ANDROID_KEY_PASSWORD` and the password.
4. Delete `ANDROID_KEY.txt`.

## Write down which key it is

`certificate-sha256.txt` is not secret. Copy it to `mobile/scripts/release/certificate-sha256.txt` and
commit it. From then on, a release that is signed with another key stops.

## What the workflow does with it

- `.github/workflows/android-release.yml` stops at once when the key is missing.
- The key is used in a job of its own, after the app was built. No package of the build can read it.
- `mobile/scripts/release/sign.sh` signs the app and checks the result. Each change of the Android app
  tries the same steps with a key that is thrown away (`test-signing.sh`).

## If something happens to it

| What                    | Do this                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| A copy is lost          | Make a new copy from the other one                                                                                                |
| The password was seen   | Change it: make a new `.p12` file from the old one with another password, and replace both secrets. The key inside stays the same |
| Somebody else has it    | Tell people on the release page. Publish an app with a new ID and a new key. Installed copies cannot move to it by themselves     |
| It is completely gone   | The same. This is why there are two copies                                                                                        |
| Google asks for the key | Google's registration for developers (GM-133) only wants to know the certificate and one signed file, never the key itself        |
