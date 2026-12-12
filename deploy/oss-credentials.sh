#!/usr/bin/env bash
set -euo pipefail

# The S3 SDK's credential_process reads this from a pipe and refreshes it at expiration.
[[ -p /dev/stdout ]]
metadata=http://100.100.100.200/latest
token=$(curl -fsS --noproxy '*' --max-time 2 -X PUT \
    -H 'X-aliyun-ecs-metadata-token-ttl-seconds: 60' "$metadata/api/token")
curl -fsS --noproxy '*' --max-time 2 -H "X-aliyun-ecs-metadata-token: $token" \
    "$metadata/meta-data/ram/security-credentials/hailuospeak-ecs" |
    jq -ce 'select(.Code == "Success") | {Version: 1, AccessKeyId, SecretAccessKey: .AccessKeySecret, SessionToken: .SecurityToken, Expiration}'
