#!/bin/bash
# Lets GitHub put new versions of Lorebook live with a key that can do nothing else. Run it as root on the server, after
# install.sh has worked once, from a folder holding deploy/:
#   sudo deploy/setup-deploys.sh lorebook.example.com "ssh-ed25519 AAAA... github-actions-deploy-lorebook"
# Run it again, with the address alone, whenever the files in deploy/ change. That keeps the key.
set -euo pipefail
host=${1:-} key=${2:-}
name=github-actions-deploy-lorebook
lib=/usr/local/lib/lorebook
keys=/root/.ssh/authorized_keys
[[ $host =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || { echo "Usage: setup-deploys.sh ADDRESS [PUBLIC KEY]" >&2; exit 2; }
[ -z "$key" ] || [[ $key =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+\ $name$ ]] || { echo "The key must be an ed25519 public key named $name." >&2; exit 2; }
[ "$(id -u)" = 0 ] || { echo "Run this as root." >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd)
[ -e /opt/lorebook/app/lorebook ] || { echo "Run install.sh first." >&2; exit 2; }
for f in "$here"/*.sh; do bash -n "$f"; done

install -d -o root -g root -m 755 "$lib"
rm -rf "$lib/deploy.new"
install -d -o root -g root -m 755 "$lib/deploy.new"
install -o root -g root -m 755 "$here"/{install,receive,setup-deploys}.sh "$lib/deploy.new/"
install -o root -g root -m 644 "$here"/{nginx.conf,lorebook.service,lorebook-door.service,lorebook-door.socket} "$lib/deploy.new/"
rm -rf "$lib/deploy"
mv "$lib/deploy.new" "$lib/deploy"
printf '%s\n' "$host" > "$lib/host"
install -o root -g root -m 755 "$here/receive.sh" /usr/local/sbin/lorebook-deploy

if [ -n "$key" ]; then
    # Adds one line, or replaces our own earlier one. Every other key stays as it is.
    new=$(mktemp /root/.ssh/keys.XXXXXX)
    { [ ! -e "$keys" ] || awk -v n="$name" '$NF != n' "$keys"; echo "command=\"/usr/local/sbin/lorebook-deploy\",restrict $key"; } > "$new"
    [ ! -e "$keys" ] || cp -p "$keys" "$keys.before-lorebook"
    chmod 600 "$new"
    mv "$new" "$keys"
fi
if SSH_ORIGINAL_COMMAND=id /usr/local/sbin/lorebook-deploy </dev/null 2>/dev/null; then echo "The deploy command accepted something it shouldn't." >&2; exit 1; fi
echo "GitHub can now deploy Lorebook to $host, and nothing else."
