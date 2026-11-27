#!/usr/bin/env bash
set -euo pipefail

# Run via Command Assistant. The caller must pin the allowed registry repository.
image=${1:-}
revision=${2:-}
if [[ $# -ne 2 || ! $image =~ ^[a-z0-9.-]+(:[0-9]+)?(/[a-z0-9._-]+)+@sha256:[0-9a-f]{64}$ ||
      ! $revision =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Usage: bash rollout.sh <repository@sha256:digest> <git-sha>' >&2
  exit 2
fi

name=hailuospeak-acr-canary
previous=$name-previous
exec 9>/run/lock/hailuospeak-acr-canary.lock
flock -n 9

if docker container inspect "$previous" >/dev/null 2>&1; then
  echo "Refusing to overwrite $previous" >&2
  exit 1
fi

displaced=0
candidate=0
# Invoked by the EXIT trap when the rollout fails.
# shellcheck disable=SC2317
rollback() {
  if (( candidate )); then docker rm -f "$name" >&2 || true; fi
  if (( displaced )); then
    docker rename "$previous" "$name" && docker start "$name" >&2 ||
      echo 'Could not restore the previous canary' >&2
  fi
}

docker pull "$image" >&2
trap rollback EXIT
if owner=$(docker container inspect --format '{{index .Config.Labels "com.hailuospeak.acr-canary"}}' "$name" 2>/dev/null); then
  if [[ $owner != true ]]; then
    echo "Refusing to replace an unrelated container named $name" >&2
    exit 1
  fi
  docker rename "$name" "$previous"
  displaced=1
  docker stop "$previous" >&2
fi

candidate=1
docker run -d --name "$name" --label com.hailuospeak.acr-canary=true \
  --network none --read-only --user 65534:65534 --cap-drop ALL \
  --security-opt no-new-privileges --memory 64m --pids-limit 32 \
  --restart unless-stopped "$image" >&2

for ((attempt = 0; attempt < 10; ++attempt)); do
  if served=$(docker exec "$name" /bin/busybox wget -qO- http://127.0.0.1:8080/revision 2>/dev/null); then
    if [[ $served != "$revision" ]]; then
      echo 'Canary served the wrong revision' >&2
      exit 1
    fi
    trap - EXIT
    if (( displaced )); then docker rm "$previous" >&2; fi
    printf 'CANARY_REVISION=%s\n' "$served"
    exit 0
  fi
  sleep 1
done
echo 'Canary did not become healthy' >&2
exit 1
