#!/usr/bin/env bash
# A release is made only from a commit that is on main, because only main has passed every test.
# It needs a checkout with the whole history.
#   on-main.sh [commit, or the one that is checked out]
set -euo pipefail
commit=$(git rev-parse --verify "${1:-HEAD}^{commit}")
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! git merge-base --is-ancestor "$commit" refs/remotes/origin/main; then
  echo "::error::The commit $commit is not on main. Merge it first, then make the tag again. See docs/protect-main.md"
  exit 1
fi
echo "The commit $commit is on main."
