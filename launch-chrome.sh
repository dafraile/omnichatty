#!/usr/bin/env bash
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"

# Pick a Chromium-based browser. Override with BROWSER=<path> if you want.
BROWSER_CANDIDATES=(
  "${BROWSER:-}"
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  "/Applications/Chromium.app/Contents/MacOS/Chromium"
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
  "/Applications/Arc.app/Contents/MacOS/Arc"
)

BIN=""
for c in "${BROWSER_CANDIDATES[@]}"; do
  if [ -n "$c" ] && [ -x "$c" ]; then BIN="$c"; break; fi
done

if [ -z "$BIN" ]; then
  echo "No Chromium-based browser found. Set BROWSER=/path/to/binary and retry." >&2
  exit 1
fi

# One profile per browser so they don't stomp on each other.
SLUG="$(basename "$BIN" | tr '[:upper:] ' '[:lower:]-')"
PROFILE_DIR="$HERE/profiles/$SLUG"
mkdir -p "$PROFILE_DIR"

echo "→ using:   $BIN" >&2
echo "→ profile: $PROFILE_DIR" >&2

exec "$BIN" \
  --remote-debugging-port=9222 \
  --user-data-dir="$PROFILE_DIR" \
  --no-first-run \
  --no-default-browser-check \
  "https://chatgpt.com" \
  "https://claude.ai"
