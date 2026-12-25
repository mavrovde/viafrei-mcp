#!/usr/bin/env bash
# image-scan.sh IMAGE: refuses an image in the local docker with a HIGH or CRITICAL finding of Trivy, a known hole that
# has a fix or a secret in a file. CI scans the image of every change, image.yml the one it is about to push.
# Exit 0 clean, 1 a finding (or Trivy failed), 2 a wrong call.
set -euo pipefail

[[ $# == 1 && -n $1 ]] || { echo "usage: $0 <image>" >&2; exit 2; }
exec "${DOCKER:-docker}" run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy:0.76.0@sha256:2416d1f74045b57274df1a340eee6b510cacd73c66a6ccb8da092b117eb7d222 \
  image --exit-code 1 --severity HIGH,CRITICAL --ignore-unfixed --scanners vuln,secret --no-progress \
  --db-repository mirror.gcr.io/aquasec/trivy-db:2,ghcr.io/aquasecurity/trivy-db:2 "$1"
