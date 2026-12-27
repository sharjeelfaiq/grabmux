# How main is protected

`main` is what the website shows and what every release is built from. So a change gets there only
through a pull request, and only after its tests have passed.

## What GitHub tests

Each push to a branch starts the workflow "All checks" (`.github/workflows/all-checks.yml`). It finds
out which parts changed, runs the tests of these parts, and ends with one check that is also called
**All checks**. This last check stands for all others:

- It waits for every part that changed.
- A part that did not change is skipped, and that does not block.
- A test that failed or was stopped makes it fail.

| Part         | When it is tested                                              | Workflow             |
| ------------ | -------------------------------------------------------------- | -------------------- |
| `shared`     | A change in `shared/`                                          | `shared.yml`         |
| `desktop`    | A change in `desktop/` or `shared/`                            | `checks.yml`         |
| `installer`  | A change to packaging, updates, the database or the sign-in    | `installer.yml`      |
| `mobile`     | A change in `mobile/` or `shared/`                             | `android-checks.yml` |
| `website`    | A change in `website/`, or in the files of the apps it shows   | `website.yml`        |
| `winget`     | A change to the files for winget                               | `winget.yml`         |
| `repository` | A change to documents, or to the workflows and their own tests | `repository.yml`     |

So a change in `shared/` always runs the tests of both apps. `.github/scripts/parts.mjs` has the exact
list, and `npm run check` at the top of the repository uses the same one. "Changed" means changed since the branch left `main`, so a fault cannot hide behind a later push.
A part whose files are exactly the same as in a run that passed is not tested again.

A pull request from this repository needs no second run, because its branch was tested when it was
pushed. A pull request from somebody else's copy runs the tests itself. For new contributors, GitHub
waits until the owner allows it.

A release (`release.yml`, `android-release.yml`) runs every test again and first looks whether its
commit is on `main`. If it is not, it stops.

## Switch the rule on

Only the owner can do this, once, on GitHub. The names are those of GitHub in December 2026.

First merge the pull request that brings "All checks" to `main`. Then:

1. Open https://github.com/sharjeelfaiq/grabmux and choose **Settings**.
2. In the left column, under "Code, planning, and automation", choose **Rulesets** and again
   **Rulesets**.
3. Choose **New ruleset**, then **New branch ruleset**.
4. Ruleset name: `Protect main`.
5. Enforcement status: change **Disabled** to **Active**.
6. Leave the **Bypass list** empty. Then the rule also holds for you, and nobody breaks it by mistake.
7. Under "Target branches", choose **Add a target**, then **Include default branch**.
8. Under "Branch protections", switch on:
   - **Restrict deletions** (is on already).
   - **Block force pushes** (is on already).
   - **Require a pull request before merging**. Leave "Required approvals" at **0**, because nobody can
     approve their own pull request.
   - **Require status checks to pass**. Below it:
     - Switch on **Require branches to be up to date before merging**.
     - Choose **Add checks**, type `All checks` and choose it from the list, with "GitHub Actions" as its
       source. Add no other check: this one stands for all.
9. Leave everything else as it is and choose **Create**.

To see that it works, open a pull request. Until "All checks" is green, it cannot be merged.

"Up to date" means that a branch first takes in the newest `main`, with the button "Update branch" on
its page. This is what makes sure that the tested files are the ones that reach `main`.

## Protect the published versions

Also only the owner, once, under **Settings** of the repository:

1. **Rulesets**, **New ruleset**, **New tag ruleset**. Name: `Protect releases`. Enforcement status: **Active**. Bypass
   list: **Repository admin** and nobody else. Under "Target tags" include by pattern `[0-9]*` and `android-[0-9]*`.
   Switch on **Restrict creations**, **Restrict updates**, **Restrict deletions** and **Block force pushes**. Then only an
   admin can make the tag that starts a release.
2. **Environments**, `release`: [android/signing.md](android/signing.md#give-it-to-github-once) has the steps.
3. **General**, "Releases": switch on **Enable release immutability**. From then on, the files and the tag of a published
   version can never be changed, by nobody. Older versions stay as they are.
4. **Actions**, **General**: require approval for all outside contributors, set "Workflow permissions" to **Read**, and
   leave "Allow GitHub Actions to create and approve pull requests" off.
5. **Collaborators** and **GitHub Apps**: remove whoever does not need to write. Nobody but the owner is an admin.

To see that it works: the next Android release waits for your yes, the page of the next published version says
"Immutable", and a pull request with a red "All checks" has no usable merge button.

## The usual way of a change

1. Make a branch, commit there and push it.
2. Wait for "All checks". Correct what fails and push again.
3. Open a pull request, and choose "Update branch" if GitHub offers it.
4. When "All checks" is green, merge it.

## In an emergency

An emergency is a serious fault in a published version or on the website that cannot wait, while a
test fails for a reason that has nothing to do with the change.

1. Look at the failed test first. If a download or one of GitHub's computers failed, open the run and
   choose **Re-run jobs**, then **Re-run failed jobs**. This is usually enough.
2. If GitHub itself has a fault, https://www.githubstatus.com says so. Wait if you can.
3. If the published version is the fault, [taking it back](maintenance.md#when-a-published-version-is-faulty)
   needs no change on `main`.
4. Only if nothing else helps: open the ruleset "Protect main", set **Enforcement status** to
   **Disabled**, merge this one pull request, and set it back to **Active** at once. Write down in the
   pull request why. Then correct the test in the next pull request.

Never delete or weaken a test to get a change through. Never tag a release of a commit whose tests
failed: the release runs them again and stops too.
