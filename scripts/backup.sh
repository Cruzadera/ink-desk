#!/usr/bin/env bash
# Exports the studio data and stores it, encrypted, in a restic repository (APP-12). See docs/backups.md.
# Arguments are passed to the export: `bash scripts/backup.sh --env production --remote`.
set -euo pipefail

: "${RESTIC_REPOSITORY:?Set RESTIC_REPOSITORY}"
: "${RESTIC_PASSWORD:?Set RESTIC_PASSWORD}"

cd "$(dirname "$0")/.."

# The package is not encrypted: it lives only as long as this run.
package=$(mktemp -d)
trap 'rm -rf "$package"' EXIT

npm run export -- "$package" "$@"

# Only production copies are `inkdesk`: a trial run can never replace one of them.
host=inkdesk-local
if [[ " $* " == *" --env production "* && " $* " == *" --remote "* ]]; then host=inkdesk; fi

restic cat config >/dev/null 2>&1 || restic init
# Removes only locks left by a run that was interrupted.
restic unlock
# The host is fixed because restic applies retention per host, and every runner has a different name.
# restic keeps one copy per day of this zone, UTC-6: a delayed night run still counts as its own day.
(cd "$package" && TZ=Etc/GMT+6 restic backup --host "$host" .)
restic forget --host "$host" --group-by host --keep-daily 7 --keep-within-weekly 1m --prune
# Reads a sample of the stored data: a plain check does not notice damaged files.
restic check --read-data-subset=5%
