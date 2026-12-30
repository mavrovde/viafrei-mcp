#!/usr/bin/env bash
# tree-green.sh TREE [NAME WORKFLOW]: did a run pass on exactly this tree already? CI asks it on main, where a merged
# pull request usually leaves the tree its own run has tested, and then does not test the same files a second time. A
# release asks it for its mutants (NAME mutants-vX.Y.Z, the release they were counted from; mutation-release.yml).
#
# The last job of such a run writes an artefact `<name>-<tree>` (CI: `green-<tree>`) once every other job passed. That
# counts only when the run that wrote it is that workflow's, belongs to a branch of this repository (a fork could write
# any artefact), and is itself completed with success. Everything else, an answer that cannot be read included, is "no":
# then the work is done.
#
# Prints green=true (with run=<id>) or green=false, and why, and writes it to $GITHUB_OUTPUT. Needs GH_REPO and GH_TOKEN; GH_BIN names
# another gh (the self-test). Exit 0, or 2 for a wrong call.
set -euo pipefail

TREE=${1:-} NAME=${2:-green} WORKFLOW=${3:-ci.yml}
[[ $# -ne 2 && $TREE =~ ^[0-9a-f]{40}$ && $NAME =~ ^(green|mutants-v[0-9]+\.[0-9]+\.[0-9]+)$ && $WORKFLOW =~ ^[a-z-]+\.yml$ && ${GH_REPO:-} =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "usage: GH_REPO=owner/repo $0 <40-hex tree> [name workflow.yml]" >&2; exit 2; }
GH=${GH_BIN:-gh}
answer() { echo "$2"; if [[ -n ${3:-} ]]; then echo "run=$3" | tee -a "${GITHUB_OUTPUT:-/dev/null}"; fi; echo "green=$1" | tee -a "${GITHUB_OUTPUT:-/dev/null}"; exit 0; }

ids=$("$GH" api --paginate "repos/$GH_REPO/actions/artifacts?name=$NAME-$TREE&per_page=100" \
  --jq ".artifacts[] | select(.name == \"$NAME-$TREE\" and .workflow_run.head_repository_id == .workflow_run.repository_id) | .workflow_run.id") \
  || answer false "the artefacts could not be read, so the tree counts as not tested"
[[ -n $ids ]] || answer false "no run of $WORKFLOW has passed on tree $TREE"
while read -r id; do
  run=$("$GH" api "repos/$GH_REPO/actions/runs/$id" --jq '"\(.path) \(.status) \(.conclusion)"') || continue
  if [[ $run == ".github/workflows/$WORKFLOW completed success" ]]; then answer true "run $id of $WORKFLOW passed on exactly this tree ($TREE)" "$id"; fi
done <<<"$ids"
answer false "no run that wrote $NAME-$TREE is a completed, green one of $WORKFLOW"
