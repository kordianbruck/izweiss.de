#!/usr/bin/env bash
# Build the site and commit the output to the `deploy` branch (orphan branch
# containing only the built files). On the server: git clone -b deploy …, then git pull.
#
# Fails on Hugo warnings unless ALLOW_WARNINGS=1.
set -euo pipefail

branch="${DEPLOY_BRANCH:-deploy}"
root="$(git rev-parse --show-toplevel)"
cd "$root"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Working tree has uncommitted changes; commit them first." >&2
  exit 1
fi
rev="$(git rev-parse --short HEAD)"

build="$(mktemp -d)"
worktree="$(mktemp -d)"
cleanup() { git worktree remove --force "$worktree" 2>/dev/null || true; rm -rf "$build" "$worktree"; }
trap cleanup EXIT

hugo_flags=(--gc --minify --destination "$build")
[ "${ALLOW_WARNINGS:-0}" = 1 ] || hugo_flags+=(--panicOnWarning)
hugo "${hugo_flags[@]}"

# Base on the remote branch when there is one, so local runs and CI never diverge.
git fetch --quiet origin "$branch" 2>/dev/null || true
if git show-ref --verify --quiet "refs/remotes/origin/$branch"; then
  git worktree add --quiet -B "$branch" "$worktree" "origin/$branch"
elif git show-ref --verify --quiet "refs/heads/$branch"; then
  git worktree add --quiet "$worktree" "$branch"
else
  git worktree add --quiet --detach "$worktree"
  git -C "$worktree" checkout --quiet --orphan "$branch"
fi

rsync -a --delete --exclude .git "$build"/ "$worktree"/
git -C "$worktree" add -A
if git -C "$worktree" diff --cached --quiet; then
  echo "No changes; $branch is up to date."
else
  git -C "$worktree" commit --quiet -m "Build from $rev"
  echo "Committed build of $rev to $branch. Push with: git push origin $branch"
fi
