#!/usr/bin/env bash
# Renders the social share image (public/og.jpg, 1200 × 630) and the home-screen icon
# (public/apple-touch-icon.png, 180 × 180) from the HTML sources in scripts/og/,
# using a headless Chromium browser (Edge or Chrome) and ffmpeg.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
pub="$here/../public"
browser="${BROWSER_BIN:-}"
for b in "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" "/c/Program Files/Google/Chrome/Application/chrome.exe" "$(command -v google-chrome || true)" "$(command -v chromium || true)"; do
  [ -z "$browser" ] && [ -n "$b" ] && [ -x "$b" ] && browser="$b"
done
[ -n "$browser" ] || { echo "No Chromium browser found; set BROWSER_BIN"; exit 1; }
tmp="$(mktemp -d)"
url() { if command -v cygpath >/dev/null; then echo "file:///$(cygpath -m "$1")"; else echo "file://$1"; fi; }
out() { if command -v cygpath >/dev/null; then cygpath -w "$1"; else echo "$1"; fi; }
shot() { "$browser" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --window-size="$2" --virtual-time-budget=8000 --screenshot="$(out "$3")" "$(url "$1")" >/dev/null 2>&1; }
shot "$here/og/og.html" 1200,630 "$tmp/og.png"
shot "$here/og/icon.html" 180,180 "$tmp/icon.png"
ffmpeg -v error -y -i "$tmp/og.png" -vf "crop=1200:630:0:0" -q:v 2 "$pub/og.jpg"
ffmpeg -v error -y -i "$tmp/icon.png" -vf "crop=180:180:0:0" "$pub/apple-touch-icon.png"
rm -rf "$tmp"
ls -la "$pub/og.jpg" "$pub/apple-touch-icon.png"
