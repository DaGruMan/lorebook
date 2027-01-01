#!/bin/bash
# Lets GitHub put a new Lorebook live, and nothing else. setup-deploys.sh installs this, owned by root, as
# /usr/local/sbin/lorebook-deploy, and the deploy key can run only this:
#
#   ssh root@server "deploy <commit>" < lorebook.tgz
#
# The package may hold the program and the files in web/. Anything that runs as root or changes the server (install.sh,
# the systemd units, nginx's settings) comes from the copy that setup-deploys.sh left in /usr/local/lib/lorebook.
# If the package's copy of those differs, nothing is installed: run setup-deploys.sh again first.
main() {
    set -euo pipefail
    umask 022
    export PATH=/usr/sbin:/usr/bin:/sbin:/bin
    local lib=/usr/local/lib/lorebook saved=/root/lorebook-backups data=/var/lib/lorebook
    local host size commit copy f before
    [[ ${SSH_ORIGINAL_COMMAND:-} =~ ^deploy\ ([0-9a-f]{40})$ ]] || { echo "Refused: this key can only deploy Lorebook." >&2; exit 2; }
    commit=${BASH_REMATCH[1]}
    host=$(cat "$lib/host")

    exec 9>/run/lock/lorebook-deploy.lock
    flock -w 300 9 || { echo "Another deploy is still running." >&2; exit 1; }
    work=$(mktemp -d /root/lorebook-deploy.XXXXXX)
    trap 'rm -rf "$work"' EXIT

    # 20 MB at most packed, and 100 MB unpacked.
    timeout 120 head -c 20000001 > "$work/in.tgz"
    size=$(stat -c %s "$work/in.tgz")
    [ "$size" -gt 0 ] && [ "$size" -le 20000000 ] || { echo "Refused: the package is empty or too big." >&2; exit 1; }
    gzip -dc "$work/in.tgz" 2>/dev/null | head -c 100000001 > "$work/in.tar" || true
    [ "$(stat -c %s "$work/in.tar")" -le 100000000 ] || { echo "Refused: the package is too big unpacked." >&2; exit 1; }

    # Plain files and folders only, under names we expect. No links, so nothing can point elsewhere on the disk.
    tar -tvf "$work/in.tar" > "$work/long" && tar -tf "$work/in.tar" > "$work/names" || { echo "Refused: not a package." >&2; exit 1; }
    if grep -qvE '^[-d]' "$work/long" || grep -qvE '^(lorebook|web/|deploy/|(web|deploy)/[A-Za-z0-9_][A-Za-z0-9_./-]*)$' "$work/names" ||
        grep -qE '(^|/)\.\.?(/|$)|//' "$work/names"; then
        echo "Refused: the package holds something other than Lorebook's files." >&2
        exit 1
    fi
    mkdir "$work/new" "$work/go"
    tar -xf "$work/in.tar" -C "$work/new" --no-same-owner --no-same-permissions
    for f in lorebook web/page.wasm web/demo/index.html; do
        [ -f "$work/new/$f" ] || { echo "Refused: $f is missing." >&2; exit 1; }
    done
    if ! diff -rq "$lib/deploy" "$work/new/deploy" -x README.md -x remove.sh >&2; then
        echo "Nothing was installed: the server settings in deploy/ changed. Run setup-deploys.sh again first." >&2
        exit 1
    fi
    mv "$work/new/lorebook" "$work/new/web" "$work/go/"
    cp -r "$lib/deploy" "$work/go/deploy"

    before=$(stat -c %i /opt/lorebook)

    # The notes, copied while nothing can write to them. The last ten copies stay.
    install -d -m 700 "$saved"
    copy="$saved/$(date -u +%Y%m%dT%H%M%SZ)-${commit:0:7}"
    systemctl stop lorebook-door.socket lorebook-door.service lorebook.service
    if ! { cp -a "$data" "$copy" && diff -r "$data" "$copy" >/dev/null; }; then
        systemctl start lorebook.service lorebook-door.socket
        echo "The notes couldn't be backed up, so nothing was installed." >&2
        exit 1
    fi
    if ! "$work/go/deploy/install.sh" "$host" < /dev/null; then
        echo "The install failed, so the version before it goes back." >&2
        systemctl stop lorebook-door.socket lorebook-door.service lorebook.service || true
        # Only if install.sh got as far as moving the running version aside.
        if [ "$(stat -c %i /opt/lorebook.old 2>/dev/null)" = "$before" ]; then
            rm -rf /opt/lorebook
            mv /opt/lorebook.old /opt/lorebook
        fi
        systemctl enable --now lorebook.service lorebook-door.socket
        echo "The notes from just before are in $copy" >&2
        exit 1
    fi
    printf '%s\n' "$commit" > "$lib/live"
    find "$saved" -mindepth 1 -maxdepth 1 -type d -name '20*Z-*' | sort | head -n -10 | xargs -r rm -rf --
    echo "Lorebook $commit is live."
}
main
