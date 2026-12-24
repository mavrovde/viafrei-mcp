#!/usr/bin/env bash
# release-checks.sh vX.Y.Z: did the release run of this tag pass its checks? image.yml is started by that run, but a
# maintainer can start it as well, and then nothing else says that the mutants and the real API were asked.
#
# The newest run of publish.yml on the tag that ran them must hold "Mutation / Mutation testing" and "Server e2e (real
# API)", both with success; a skipped, cancelled, missing or unfinished one is red.
#
# Needs GH_REPO and GH_TOKEN; GH_BIN names another gh (the self-test). Exit 0 passed, 1 refused, 2 a wrong call.
set -euo pipefail

TAG=${1:-}
[[ $TAG =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && ${GH_REPO:-} =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "usage: GH_REPO=owner/repo $0 <vX.Y.Z>" >&2; exit 2; }
GH=${GH_BIN:-gh}
refuse() { echo "::error::$1"; exit 1; }

id=$("$GH" api "repos/$GH_REPO/actions/workflows/publish.yml/runs?branch=$TAG&per_page=1" --jq '.workflow_runs[0].id // empty') || refuse "the release runs of $TAG could not be read"
[[ $id =~ ^[0-9]+$ ]] || refuse "$TAG has no release run: start it with 'gh workflow run publish.yml --ref $TAG'"
jobs=$("$GH" api --paginate "repos/$GH_REPO/actions/runs/$id/jobs?per_page=100" --jq '.jobs[] | "\(.conclusion) \(.name)"') || refuse "the jobs of release run $id could not be read"
for job in 'Mutation / Mutation testing' 'Server e2e (real API)'; do
  grep -qxF "success $job" <<<"$jobs" || refuse "'$job' did not pass in release run $id of $TAG; no image is built without it"
done
echo "release run $id of $TAG passed its checks"
