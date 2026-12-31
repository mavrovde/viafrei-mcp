#!/usr/bin/env bash
# mutation-repeat.sh RUN COMMIT DIR: what the repeat of a red night has to judge (mutation.yml).
#
# When the checkout is the very tree COMMIT, on which RUN planned its shards, the plan still holds: it is taken over, the
# reports that RUN has, its own and those it kept itself, go to DIR/kept/mutation-shard-K, and only the shards without one
# run. It writes DIR/mutation-plan.json and count=, parallel= and shards= to $GITHUB_OUTPUT, as mutation.mjs plan does.
# On any other tree a line or a test may have moved, and the caller plans every mutant.
#
# Needs GH_REPO and GH_TOKEN (actions: read); GH_BIN names another gh (the self-test, mutation-repeat.test.sh). Exit 0 taken
# over, 1 plan every mutant (another tree, or RUN left no plan), 2 a wrong call.
set -euo pipefail

RUN=${1:-} COMMIT=${2:-} DIR=${3:-}
[[ $# -eq 3 && $RUN =~ ^[0-9]+$ && $COMMIT =~ ^[0-9a-f]{40}$ && -d $DIR && ${GH_REPO:-} =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "usage: GH_REPO=owner/repo $0 RUN COMMIT DIR" >&2; exit 2; }
GH=${GH_BIN:-gh}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
every() { echo "every mutant is judged: $1"; rm -rf "$DIR/kept" "$DIR/mutation-plan.json"; exit 1; }

now=$(git rev-parse 'HEAD^{tree}')
then=$(git rev-parse "$COMMIT^{tree}" 2>/dev/null) || every "the commit of run $RUN is not known here"
[[ $now == "$then" ]] || every "the files are not those run $RUN judged"
"$GH" run download "$RUN" -R "$GH_REPO" -n mutation-plan -D "$work/plan" || every "run $RUN left no plan"
all=$(jq -er 'select(.mode == "full") | .shards | length | select(. > 0)' "$work/plan/mutation-plan.json") || every "the plan of run $RUN is not one of every mutant"
mkdir -p "$DIR/kept"
if [[ -d $work/plan/kept ]]; then cp -R "$work/plan/kept/." "$DIR/kept/"; fi
# None at all is possible: then every shard runs. Each artifact holds its folder, mutation-shard-K.
"$GH" run download "$RUN" -R "$GH_REPO" -p 'mutation-shard-*' -D "$work/shards" || echo "run $RUN left no shard's report"
if [[ -d $work/shards ]]; then
  while IFS= read -r f; do
    shard=$(basename "$(dirname "$f")")
    mkdir -p "$DIR/kept/$shard"
    cp "$f" "$DIR/kept/$shard/"
  done < <(find "$work/shards" -type f -path '*/mutation-shard-*/mutation.json')
fi
cp "$work/plan/mutation-plan.json" "$DIR/"
missing=()
for ((k = 1; k <= all; k++)); do [[ -s $DIR/kept/mutation-shard-$k/mutation.json ]] || missing+=("$k"); done
echo "run $RUN judged $((all - ${#missing[@]})) of $all shards on these files; judged here: ${missing[*]:-none}"
{
  echo "count=${#missing[@]}"
  echo "parallel=16"
  echo "shards=$(jq -nc '[$ARGS.positional[] | tonumber]' --args ${missing[@]+"${missing[@]}"})"
} >> "${GITHUB_OUTPUT:-/dev/stdout}"
