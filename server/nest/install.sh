#!/usr/bin/env bash
# Sets the site up on a server, from a copy of this folder: sudo bash install.sh
# Running it again updates the scripts and units and leaves the settings and entries alone.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
base=/srv/portfolio

id portfolio >/dev/null 2>&1 || useradd --system --home-dir "$base" --shell /usr/sbin/nologin portfolio
install -d -o portfolio -g portfolio "$base" "$base/releases" "$base/data"
[ -d "$base/repo/.git" ] || runuser -u portfolio -- git clone --quiet --depth 1 https://github.com/jeremy341/portfolio "$base/repo"

if [ ! -f /etc/portfolio.env ]; then
  install -m 600 "$here/portfolio.env.example" /etc/portfolio.env
  sed -i "s/^ADMIN_TOKEN=.*/ADMIN_TOKEN=$(head -c 24 /dev/urandom | base64 | tr '+/' '-_')/" /etc/portfolio.env
fi

install -D -m 755 "$here/update.sh" /usr/local/lib/portfolio/update.sh
install -m 644 "$here"/portfolio.service "$here"/portfolio-update.service "$here"/portfolio-update.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --quiet portfolio.service
systemctl enable --quiet --now portfolio-update.timer
echo "Installed. Settings: /etc/portfolio.env. First build: systemctl start portfolio-update; journalctl -u portfolio-update -f"
