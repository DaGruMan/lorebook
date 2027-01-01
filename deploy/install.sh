#!/bin/bash
# Installs or updates Lorebook on an Ubuntu server that already has nginx and certbot.
#   sudo ./install.sh lorebook.example.com     from a folder holding lorebook, web/ and deploy/
# Running it again updates the program and keeps the campaign and the password.
set -euo pipefail
host=${1:-}
[[ $host =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || { echo "Usage: install.sh ADDRESS" >&2; exit 2; }
[ "$(id -u)" = 0 ] || { echo "Run this as root." >&2; exit 2; }
here=$(cd "$(dirname "$0")/.." && pwd)
for f in lorebook web/page.wasm web/style.css web/demo/index.html web/demo/page.wasm deploy/nginx.conf; do
    [ -e "$here/$f" ] || { echo "Missing $f next to deploy/." >&2; exit 2; }
done
for c in nginx certbot openssl curl; do command -v $c >/dev/null || { echo "$c isn't installed." >&2; exit 2; }; done
nginx -t 2>/dev/null || { echo "nginx's settings are already broken, so nothing was changed." >&2; exit 1; }
site=/etc/nginx/sites-available/lorebook
link=/etc/nginx/sites-enabled/lorebook

id lorebook >/dev/null 2>&1 || useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin lorebook

# The program belongs to root, so Lorebook can't change its own code. Only data/ is its to write.
rm -rf /opt/lorebook.new
install -d -o root -g root -m 755 /opt/lorebook.new
# /opt/lorebook is all the disk Lorebook gets to see, so it holds the empty folders systemd fills in.
(cd /opt/lorebook.new && mkdir -p app dev proc run sys tmp usr/lib/x86_64-linux-gnu usr/lib64 var/lib/lorebook var/tmp
    ln -s usr/lib lib && ln -s usr/lib64 lib64)
install -m 755 "$here/lorebook" /opt/lorebook.new/app/lorebook
cp -r "$here/web" /opt/lorebook.new/app/web
chown -R root:root /opt/lorebook.new
chmod -R u=rwX,go=rX /opt/lorebook.new
ln -s /var/lib/lorebook /opt/lorebook.new/app/data
rm -rf /opt/lorebook.old
[ ! -e /opt/lorebook ] || mv /opt/lorebook /opt/lorebook.old
mv /opt/lorebook.new /opt/lorebook

printf 'LOREBOOK_HOST=%s\nLOREBOOK_CLAUDE=off\n' "$host" > /etc/lorebook.env
install -m 644 "$here"/deploy/lorebook.service "$here"/deploy/lorebook-door.s* /etc/systemd/system/
systemctl daemon-reload
systemctl enable lorebook.service lorebook-door.socket
systemctl stop lorebook-door.service 2>/dev/null || true
systemctl restart lorebook.service lorebook-door.socket

ok=
for _ in 1 2 3 4 5 6 7 8 9 10; do
    if curl -fsS -o /dev/null --unix-socket /run/lorebook-door.sock -H "Host: $host" http://lorebook/ 2>/dev/null; then ok=1; break; fi
    sleep 1
done
[ -n "$ok" ] || { journalctl -u lorebook -u lorebook-door -n 30 --no-pager; echo "Lorebook didn't start. nginx was not touched." >&2; exit 1; }

# Look at the disk the way Lorebook sees it. Anything unexpected means the wall isn't there.
inside=/proc/$(systemctl show -p MainPID --value lorebook)/root
extra=$(
    ls -A "$inside/" | grep -vxE 'app|dev|etc|lib|lib64|proc|root|run|sys|tmp|usr|var' || true
    find "$inside/etc" "$inside/root" "$inside/home" -mindepth 1 2>/dev/null | head -5 || true
    ls -A "$inside/run" | grep -vxE 'host|systemd' || true
)
if [ ! -d "$inside/app" ] || [ -n "$extra" ]; then
    systemctl stop lorebook-door.socket lorebook-door.service lorebook.service
    systemctl disable lorebook.service lorebook-door.socket
    echo "Lorebook could see more of the disk than it should, so it was stopped:" $extra >&2
    exit 1
fi

if [ ! -s /etc/nginx/lorebook.htpasswd ]; then
    password=$(openssl rand -base64 18 | tr '+/' '-_')
    hash=$(printf '%s' "$password" | openssl passwd -6 -stdin)
    (umask 077; printf 'gm:%s\n' "$hash" > /etc/nginx/lorebook.htpasswd; printf 'https://%s\nname: gm\npassword: %s\n' "$host" "$password" > /root/lorebook-login.txt)
    chown root:www-data /etc/nginx/lorebook.htpasswd
    chmod 640 /etc/nginx/lorebook.htpasswd
    echo "The name and password are in /root/lorebook-login.txt"
fi

# Puts a settings file in place only if nginx accepts it, and puts the old one back if not.
use() {
    local before=
    [ ! -e "$site" ] || { before=$(mktemp); cp "$site" "$before"; }
    cat > "$site"
    ln -sfn "$site" "$link"
    if nginx -t; then systemctl reload nginx; return; fi
    if [ -n "$before" ]; then cp "$before" "$site"; else rm -f "$site" "$link"; fi
    echo "nginx refused the new settings, so the old ones are back." >&2
    exit 1
}

if [ ! -e "/etc/letsencrypt/live/$host/fullchain.pem" ]; then
    printf 'server {\n    listen 80;\n    listen [::]:80;\n    server_name %s;\n    location /.well-known/acme-challenge/ { root /var/www/html; }\n    location / { return 404; }\n}\n' "$host" | use
    mkdir -p /var/www/html
    certbot certonly --webroot -w /var/www/html -d "$host" --non-interactive --deploy-hook "systemctl reload nginx"
fi
sed "s/@HOST@/$host/g" "$here/deploy/nginx.conf" | use
echo "Lorebook is at https://$host"
