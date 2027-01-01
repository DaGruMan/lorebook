#!/bin/bash
# Takes Lorebook off the server. The campaign stays in /var/lib/lorebook unless you delete it.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this as root." >&2; exit 2; }
rm -f /etc/nginx/sites-enabled/lorebook /etc/nginx/sites-available/lorebook /etc/nginx/lorebook.htpasswd
nginx -t && systemctl reload nginx
systemctl disable --now lorebook-door.socket lorebook-door.service lorebook.service 2>/dev/null || true
rm -f /etc/systemd/system/lorebook.service /etc/systemd/system/lorebook-door.s* /etc/lorebook.env /root/lorebook-login.txt /run/lorebook-door.sock
systemctl daemon-reload
rm -rf /opt/lorebook /opt/lorebook.old /opt/lorebook.new
echo "Removed. The campaign is still in /var/lib/lorebook, and the certificate is still with certbot."
