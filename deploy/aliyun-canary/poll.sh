#!/usr/bin/env bash
set -euo pipefail

repo=${1:?Usage: poll.sh <repository>}
if [[ ! $repo =~ ^[a-z0-9.-]+(:[0-9]+)?(/[a-z0-9._-]+)+$ ]]; then
  echo 'Expected a registry repository without a tag' >&2
  exit 2
fi

tag=$repo:latest
docker pull --quiet "$tag" >&2
image=$(docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$tag" |
  awk -v prefix="$repo@" 'index($0, prefix) == 1')
revision=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$tag")

current=$(docker container inspect --format '{{.State.Running}} {{.Config.Image}}' hailuospeak-acr-canary 2>/dev/null || true)
if [[ $current != "true $image" ]]; then
  exec bash "$(dirname -- "$0")/rollout.sh" "$image" "$revision"
fi
