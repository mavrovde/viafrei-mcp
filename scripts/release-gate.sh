#!/usr/bin/env bash
# release-gate.sh: may the tag this run is on be released? The one gate of publish.yml (npm) and image.yml (the image).
#
# It passes only when the run is on an annotated tag vX.Y.Z that equals both package.json versions, points at this run's
# commit and is on main, and CI passed on that commit (scripts/ci-gate.mjs). Then it writes version=, minor=, commit=,
# highest= and highest_in_minor= to $GITHUB_OUTPUT.
#
# Runs in a full checkout of the tag. Reads GITHUB_REF, GITHUB_SHA, GITHUB_OUTPUT, GH_REPO and GH_TOKEN; GH_BIN names
# another gh (the self-test). Exit 0 go on, 1 refused.
set -euo pipefail

GH=${GH_BIN:-gh}
FINAL='^v[0-9]+\.[0-9]+\.[0-9]+$'
refuse() { echo "::error::release gate: $1"; exit 1; }

[[ ${GITHUB_REF:-} == refs/tags/* ]] || refuse "this run is on '${GITHUB_REF:-nothing}', not on a tag; start it on the tag (gh workflow run <file> --ref vX.Y.Z)"
TAG=${GITHUB_REF#refs/tags/}
[[ $TAG =~ $FINAL ]] || refuse "'$TAG' is not a final vX.Y.Z tag"
version=${TAG#v}
minor=${version%.*}

[[ $("$GH" api "repos/$GH_REPO/git/ref/tags/$TAG" --jq .object.type) == tag ]] || refuse "$TAG is a lightweight tag; a release needs an annotated tag (git tag -a)"
for f in package.json server/package.json; do
  pkg=$(jq -r .version "$f")
  [[ $pkg == "$version" ]] || refuse "$TAG does not equal the version in $f ($pkg)"
done
commit=$(git rev-parse "$TAG^{commit}")
# The signing certificate records GITHUB_SHA, so the tag and the run are one commit or nothing is released.
[[ $commit == "$GITHUB_SHA" ]] || refuse "$TAG points at $commit, but this run was started for $GITHUB_SHA"
git fetch --quiet --no-tags origin +refs/heads/main:refs/remotes/origin/main || refuse "main could not be read"
git merge-base --is-ancestor "$commit" refs/remotes/origin/main || refuse "$TAG points at a commit that is not on main"

runs=$(mktemp)
trap 'rm -f "$runs"' EXIT
"$GH" api --paginate --slurp "repos/$GH_REPO/actions/runs?head_sha=$commit&per_page=100" > "$runs" || refuse "the workflow runs of $commit could not be read"
node scripts/ci-gate.mjs "$commit" "$GH_REPO" < "$runs" || refuse "CI did not pass on $commit"

newest() { git tag -l "$1" | grep -E "$FINAL" | sort -V | tail -n 1; }
{
  echo "version=$version"
  echo "minor=$minor"
  echo "commit=$commit"
  echo "highest=$([[ $(newest 'v*') == "$TAG" ]] && echo true || echo false)"
  echo "highest_in_minor=$([[ $(newest "v$minor.*") == "$TAG" ]] && echo true || echo false)"
} | tee -a "${GITHUB_OUTPUT:-/dev/null}"
