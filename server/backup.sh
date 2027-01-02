#!/usr/bin/env bash
# Keeps a dated copy of the guest book: the entries and the counter beside them.
# Run it as the account that owns the data:  bash backup.sh
# DATA_FILE and BACKUP_DIR can be set; otherwise DATA_FILE is read from ~/guestbook.env.
set -euo pipefail
umask 077

data=${DATA_FILE:-$(sed -n 's/^DATA_FILE=//p' "$HOME/guestbook.env")}
[ -n "$data" ] || { echo "DATA_FILE is not set." >&2; exit 1; }
out=${BACKUP_DIR:-$HOME/backups}

files=()
for file in "$data" "$data.number"; do
  if [ -f "$file" ]; then files+=("$(basename "$file")"); fi
done
if [ ${#files[@]} -eq 0 ]; then echo "Nothing to back up yet: $data does not exist."; exit 0; fi

mkdir -p "$out"
archive=$out/guestbook-$(date -u +%Y%m%dT%H%M%SZ).tar.gz
tar -C "$(dirname "$data")" -czf "$archive" "${files[@]}"
echo "Saved $archive"

# Not run from here: the bucket and its keys are for the owner to set up.
echo "To copy it to an R2 bucket, once rclone has a remote called r2:"
echo "  rclone copy \"$archive\" r2:YOUR-BUCKET/guestbook/"
