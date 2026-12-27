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

GitHub signs each release with it. Only one job of one workflow can read it there, after you have said yes, and nobody
can see it again, also not the owner. That is why the two copies matter.

1. Open the repository on GitHub, then **Settings**, **Environments**. Open `release`, or choose **New environment** and
   name it `release`.
2. Switch on **Required reviewers**, add yourself and leave "Prevent self-review" off. Switch off "Allow administrators
   to bypass configured protection rules". Under "Deployment branches and tags" choose **Selected branches and tags** and
   add the tag rule `android-*`. Save.
3. If `ANDROID_KEY.txt` is gone, make it again in Git Bash from your safe copy. It shows nothing on the screen:

   ```bash
   cd ~/grabmux-key && openssl base64 -A -in grabmux-release.p12 -out ANDROID_KEY.txt
   ```

4. Below "Environment secrets" choose **Add environment secret**. Name: `ANDROID_KEY`. Value: the whole text of the file
   `ANDROID_KEY.txt`.
5. Do the same with the name `ANDROID_KEY_PASSWORD` and the password.
6. Delete `ANDROID_KEY.txt`.
7. If the two names are also under **Secrets and variables**, **Actions**, **Repository secrets**, delete them there once
   a release was signed with those of the environment.

## Say yes to a release

After its tests, the workflow "Android release" waits, and GitHub sends a message. Open the run and look first:

- You made this tag yourself, and its number is the one that you want to publish.
- The run belongs to the newest commit of `main` that you know, and all jobs before "sign" are green.
- The files `.github/workflows/android-release.yml` and `mobile/scripts/release/sign.sh` have not changed since the last
  release, or you know why.

Then choose **Review deployments**, `release`, **Approve and deploy**. If anything is unknown to you, choose **Reject** and
go on with [the first hour](../maintenance.md#the-first-hour-after-a-theft).

## Write down which key it is

`certificate-sha256.txt` is not secret. Copy it to `mobile/scripts/release/certificate-sha256.txt` and
commit it. From then on, a release that is signed with another key stops.

## What the workflow does with it

- `.github/workflows/android-release.yml` uses the key in a job of its own, after the app was built and after your yes. No
  package of the build can read it, and a test watches that no other job names it.
- That job takes its scripts from `main` and looks itself whether the tagged commit is there. Without a key it stops.
- `mobile/scripts/release/sign.sh` signs the app and checks the result. Each change of the Android app
  tries the same steps with a key that is thrown away (`test-signing.sh`).

## If something happens to it

| What                    | Do this                                                                                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A copy is lost          | Make a new copy from the other one                                                                                                                                                                          |
| The password was seen   | Change it: make a new `.p12` file from the old one with another password, and replace both secrets. The key inside stays the same                                                                           |
| Somebody else has it    | Tell people on the release page. Follow [the first hour](../maintenance.md#the-first-hour-after-a-theft), then publish an app with a new ID and a new key. Installed copies cannot move to it by themselves |
| It is completely gone   | The same. This is why there are two copies                                                                                                                                                                  |
| Google asks for the key | Google's registration for developers (GM-133) only wants to know the certificate and one signed file, never the key itself                                                                                  |
