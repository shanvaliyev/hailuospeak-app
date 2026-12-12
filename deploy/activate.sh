#!/usr/bin/env bash
set -euo pipefail

bucket=$1
revision=$2
checksum=$3
[[ $revision =~ ^[a-f0-9]{40}$ && $checksum =~ ^[a-f0-9]{64}$ ]]

root=/opt/hailuospeak
exec 9>"$root/deploy.lock"
flock -n 9
test -s "$root/shared/.env"
previous=$(readlink "$root/current" || true)
release=$(mktemp -d "$root/releases/$revision.XXXXXX")
cd "$release"

ossutil cp "oss://$bucket/releases/hailuospeak/$revision.tar.gz" release.tar.gz
echo "$checksum  release.tar.gz" | sha256sum -c -
tar -xzf release.tar.gz
rm release.tar.gz
ln -s "$root/shared/.env" .env
ln -s "$root/shared/storage" storage
./hailuospeak-app speech:install
./hailuospeak-app migrate --force

activate() {
    ln -sfn "$1" "$root/next" && mv -Tf "$root/next" "$root/current" &&
        sudo -n /usr/bin/systemctl restart hailuospeak.service &&
        curl -fs -o /dev/null --retry 10 --retry-connrefused --retry-delay 1 --max-time 3 http://127.0.0.1:8000/up
}

if ! activate "$release"; then
    echo "Release $revision failed to start." >&2
    if [[ -n $previous ]]; then
        activate "$previous"
    fi
    exit 1
fi

# Keep the running release and its immediate predecessor.
find "$root/releases" -mindepth 1 -maxdepth 1 -type d -name '*.??????' \
    ! -path "$release" ! -path "$previous" -exec rm -rf -- {} +
echo "Deployed $revision"
