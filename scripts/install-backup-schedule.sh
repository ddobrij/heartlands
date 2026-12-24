#!/bin/bash
# Sets up the daily database dump on this Mac (run once from the project folder: ./scripts/install-backup-schedule.sh).
#
# macOS does not let background jobs read ~/Documents, so the job lives outside it, in ~/dragons-backups/app:
# a copy of scripts/backup-db.mjs, the small "pg" library and a private .env with only DATABASE_URL.
# Dumps go to ~/dragons-backups (never into the project, so never to GitHub). The job wakes every hour
# and makes a dump if there is none since the last 04:00, so a dump missed in sleep is made once the Mac is in use.
# caffeinate keeps an idle Mac awake while the dump runs (a closed lid still sleeps; the next hour tries again).
# Run it again after changing backup-db.mjs or the database address. Remove: ./scripts/install-backup-schedule.sh --remove
set -euo pipefail

LABEL="com.dragons.db-backup"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DIR="$HOME/dragons-backups"
APP="$DIR/app"
NODE="$(command -v node)"

if [ "${1:-}" = "--remove" ]; then
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  rm -rf "$APP"
  echo "Daily dump switched off. The dumps themselves stay in $DIR."
  exit 0
fi

cd "$(dirname "$0")/.."
URL_LINE="$(grep -E '^DATABASE_URL=' .env || true)"
[ -n "$URL_LINE" ] || { echo "No DATABASE_URL in .env"; exit 1; }

mkdir -p "$APP"
cp scripts/backup-db.mjs "$APP/backup-db.mjs"
PG_VERSION="$(node -p 'require("./node_modules/pg/package.json").version')"
( cd "$APP" && [ -f package.json ] || echo '{"private":true,"type":"module"}' > package.json
  npm install --no-audit --no-fund --silent "pg@$PG_VERSION" )
umask 077
printf '%s\n' "$URL_LINE" > "$APP/.env"
chmod 600 "$APP/.env"

mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/caffeinate</string>
    <string>-i</string>
    <string>$NODE</string>
    <string>--env-file=$APP/.env</string>
    <string>$APP/backup-db.mjs</string>
    <string>--if-needed</string>
  </array>
  <key>WorkingDirectory</key><string>$APP</string>
  <key>StartCalendarInterval</key>
  <dict><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$DIR/launchd.log</string>
  <key>StandardErrorPath</key><string>$DIR/launchd.log</string>
</dict>
</plist>
PLIST

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Daily dump is on: one a day after 04:00, checked every hour, into $DIR."
echo "Make one now: node --env-file=.env scripts/backup-db.mjs   (result in $DIR/backup.log)"
