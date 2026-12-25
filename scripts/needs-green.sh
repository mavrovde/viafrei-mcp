#!/usr/bin/env bash
# needs-green.sh: the last job of CI. It passes only when every job it needs succeeded; a skipped, cancelled or failed
# one is red. The one exception: on a tree a green run has tested already (GREEN=true, scripts/tree-green.sh), every
# job but `tree` was skipped on purpose - all of them, or it is red too.
#
# NEEDS is GitHub's `toJSON(needs)`. Exit 0 green, 1 red, 2 when NEEDS cannot be read.
set -euo pipefail

results=$(jq -er 'to_entries | if length < 2 then error("too few jobs") else .[] | "\(.key) \(.value.result)" end' <<<"${NEEDS:-}") \
  || { echo "::error::the results of the jobs could not be read"; exit 2; }
echo "$results"
want=success
if [[ ${GREEN:-} == true ]]; then want=skipped; fi
bad=0
while read -r job result; do
  expected=$want
  if [[ $job == tree ]]; then expected=success; fi
  [[ $result == "$expected" ]] || { echo "::error::job $job ended '$result', not '$expected'"; bad=1; }
done <<<"$results"
exit "$bad"
