#!/usr/bin/env bash
# mutation-repeat.test.sh: the self-test of scripts/mutation-repeat.sh, in a repository of its own with a stand-in gh. No
# network. The last line is the tally; exit 1 when a check failed.
# shellcheck disable=SC2319 # a check reads the status of the condition before it
set -uo pipefail
S=$(cd "$(dirname "$0")" && pwd)/mutation-repeat.sh
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
pass=0; fail=0
check() { if [[ $2 -eq 0 ]]; then pass=$((pass + 1)); else fail=$((fail + 1)); echo "  ✗ $1"; sed 's/^/      /' "$T/log" "$T/out"; fi; }
# The artifacts of run 7 lie in $T/art/NAME; an artifact that is not there cannot be downloaded.
cat > "$T/gh" <<'G'
#!/usr/bin/env bash
[[ "$1 $2 $3" = "run download 7" ]] || exit 9
while [[ $# -gt 1 ]]; do case $1 in -n) n=$2 ;; -p) p=$2 ;; -D) d=$2 ;; esac; shift; done
found=1
for a in "$T/art"/*; do
  [[ -e $a ]] || continue
  b=$(basename "$a")
  if [[ -n ${n:-} && $b == "$n" ]]; then mkdir -p "$d"; cp -R "$a/." "$d/"; found=0; fi
  # shellcheck disable=SC2053 # a pattern
  if [[ -n ${p:-} && $b == $p ]]; then mkdir -p "$d/$b"; cp -R "$a/." "$d/$b/"; found=0; fi
done
exit "$found"
G
chmod +x "$T/gh"
export T GH_BIN=$T/gh GH_REPO=o/r GITHUB_OUTPUT=$T/out
mkdir "$T/repo"; cd "$T/repo" || exit 2
g() { git -c user.name=t -c user.email=t@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"; }
g init -q; echo 1 > a; g add a; g commit -qm a; first=$(g rev-parse HEAD); g commit -qm same --allow-empty
shard() { mkdir -p "$T/art/mutation-shard-$1/mutation-shard-$1"; echo "{\"files\":{},\"from\":\"$2\"}" > "$T/art/mutation-shard-$1/mutation-shard-$1/mutation.json"; }
fresh() { rm -rf "$T/art" "$T/dir"; mkdir -p "$T/art/mutation-plan" "$T/dir"; echo '{"mode":"full","shards":[{},{},{}]}' > "$T/art/mutation-plan/mutation-plan.json"; }
try() { : > "$T/out"; bash "$S" "${1:-7}" "${2:-$first}" "$T/dir" > "$T/log" 2>&1; code=$?; }

fresh; shard 1 a; shard 3 a; try
[[ $code = 0 && $(cat "$T/out") = $'count=1\nparallel=16\nshards=[2]' && -s $T/dir/mutation-plan.json && -s $T/dir/kept/mutation-shard-1/mutation.json && -s $T/dir/kept/mutation-shard-3/mutation.json ]]; check "the same files: only the shard without a report" $?
fresh; shard 2 b; mkdir -p "$T/art/mutation-plan/kept/mutation-shard-1"; echo '{"files":{}}' > "$T/art/mutation-plan/kept/mutation-shard-1/mutation.json"; try
[[ $code = 0 && $(tail -n 1 "$T/out") = 'shards=[3]' && -s $T/dir/kept/mutation-shard-1/mutation.json && -s $T/dir/kept/mutation-shard-2/mutation.json ]]; check "a repeat of a repeat: what the first night left counts" $?
fresh; try; [[ $code = 0 && $(tail -n 1 "$T/out") = 'shards=[1,2,3]' ]]; check "no report at all: every shard of the plan" $?
fresh; shard 1 a; shard 2 a; shard 3 a; try; [[ $code = 0 && $(cat "$T/out") = $'count=0\nparallel=16\nshards=[]' ]]; check "every report there: none runs, and the gate judges them" $?
fresh; rm -r "$T/art/mutation-plan"; shard 1 a; try; [[ $code = 1 && ! -s $T/out && ! -e $T/dir/kept ]]; check "no plan: every mutant" $?
fresh; echo '{"mode":"changed","shards":[{}]}' > "$T/art/mutation-plan/mutation-plan.json"; try; [[ $code = 1 && ! -s $T/out ]]; check "a plan of a change: every mutant" $?
fresh; echo nonsense > "$T/art/mutation-plan/mutation-plan.json"; try; [[ $code = 1 && ! -s $T/out ]]; check "a plan that cannot be read: every mutant" $?
fresh; shard 1 a; try 7 "$(printf 'c%.0s' {1..40})"; [[ $code = 1 && ! -s $T/out ]]; check "a commit that is not known: every mutant" $?
echo 2 > a; g commit -qam b; fresh; shard 1 a; try; [[ $code = 1 && ! -s $T/out ]]; check "other files: every mutant" $?
try x; [[ $code = 2 ]]; check "a run that is no number is a wrong call" $?

echo "mutation-repeat.test.sh: $pass passed, $fail failed"
[[ $fail -eq 0 && $pass -ge 10 ]]
