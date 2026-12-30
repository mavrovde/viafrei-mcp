#!/usr/bin/env bash
# mutation-base.sh vX.Y.Z tag|branch: the release a change is counted from when its mutants are planned (mutation.yml).
#
# The newest PUBLISHED release: a tag whose release stopped judged nothing anybody may rely on. On a tag the one below
# the tag's own version; on a branch, a release proposal's, the version itself counts too when it is published.
#
# Prints the tag, or nothing when no release is published below it. Needs GH_REPO and GH_TOKEN; GH_BIN names another gh
# (the self-test). Exit 0, 1 when the releases cannot be read, 2 for a wrong call.
set -euo pipefail

VERSION=${1:-} ON=${2:-}
[[ $VERSION =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && $ON =~ ^(tag|branch)$ && ${GH_REPO:-} =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "usage: GH_REPO=owner/repo $0 vX.Y.Z tag|branch" >&2; exit 2; }
all=$("${GH_BIN:-gh}" api --paginate "repos/$GH_REPO/releases?per_page=100" --jq '.[] | select(.draft == false and .prerelease == false) | .tag_name') \
  || { echo "::error::the published releases could not be read" >&2; exit 1; }
published=$(grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' <<<"$all" || true)
if [[ $ON == branch ]] && grep -qxF "$VERSION" <<<"$published"; then echo "$VERSION"; exit 0; fi
base=$(printf '%s\n%s\n' "$published" "$VERSION" | sed '/^$/d' | sort -uV | grep -xF -B 1 "$VERSION" | head -n 1)
[[ $base == "$VERSION" ]] || echo "$base"
