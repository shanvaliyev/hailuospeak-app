#!/usr/bin/env bash
set -euo pipefail

# Save this as a Command Assistant shell command without custom parameters.
export DOCKER_CONFIG=/etc/hailuospeak-acr-canary/docker
# shellcheck source=/dev/null
source /etc/hailuospeak-acr-canary/config
bash /usr/local/lib/hailuospeak-acr-canary/poll.sh "$ACR_REPOSITORY"

name=hailuospeak-acr-canary
image=$(docker inspect --format '{{.Config.Image}}' "$name")
revision=$(docker exec "$name" /bin/busybox wget -qO- http://127.0.0.1:8080/revision)
printf 'DEPLOYED_IMAGE=%s\nHTTP_REVISION=%s\n' "$image" "$revision"
