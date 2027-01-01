#!/usr/bin/env bash
# Builds the newest main and puts it live, if it is new. portfolio-update.timer runs this as root
# from /usr/local/lib/portfolio/; everything that comes out of the repository runs as "portfolio".
set -euo pipefail

base=/srv/portfolio
set -a; . /etc/portfolio.env; set +a

# env -i: nothing of the settings, least of all the password, reaches what the repository runs
build() { runuser -u portfolio -- env -i -C "$base/repo" HOME="$base" PATH=/opt/node24/bin:/usr/bin:/bin "$@"; }

build git fetch --quiet --depth 20 origin "${BRANCH:-main}"
sha=$(build git rev-parse FETCH_HEAD)
[ "$(readlink "$base/current" || true)" = "releases/$sha" ] && exit 0

build git checkout --quiet --force --detach "$sha"
build git clean -qfdx -e node_modules
[ -f "$base/repo/server/site.mjs" ] || { echo "$sha has no server/site.mjs yet"; exit 0; }
build npm ci --no-audit --no-fund
build env NODE_OPTIONS=--max-old-space-size=768 ADMIN_PAGE=1 \
  PUBLIC_VISITORS_API="${PUBLIC_VISITORS_API:-}" \
  PUBLIC_GOOGLE_SITE_VERIFICATION="${PUBLIC_GOOGLE_SITE_VERIFICATION:-}" \
  PUBLIC_BING_SITE_VERIFICATION="${PUBLIC_BING_SITE_VERIFICATION:-}" \
  npm run build

release="$base/releases/$sha"
rm -rf "$release"
install -d -o portfolio -g portfolio "$release"
build cp -r dist server "$release/"

before=$(readlink "$base/current" || true)
point_at() { ln -sfn "$1" "$base/current.new" && mv -T "$base/current.new" "$base/current"; systemctl restart portfolio; }
point_at "releases/$sha"

if ! curl -fsS --retry 5 --retry-connrefused --retry-delay 1 -o /dev/null "http://127.0.0.1:${PORT:-4321}/"; then
  echo "$sha does not answer, going back"
  [ -n "$before" ] && point_at "$before"
  exit 1
fi
echo "live: $sha"

# the three newest stay, for going back by hand
ls -1dt "$base"/releases/* | tail -n +4 | xargs -r rm -rf
