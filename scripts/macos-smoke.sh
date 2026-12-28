#!/bin/bash
# Runs the built app on a real Mac (GitHub's) and checks the things that can
# only break there: signing, the Spotify script, clicks and keyboard focus.
# Usage: scripts/macos-smoke.sh path/to/Tunelet.app [folder for screenshots]
set -uo pipefail
app="$1"; out="${2:-smoke}"; here="$(cd "$(dirname "$0")" && pwd)"
log="$HOME/Library/Logs/com.tunelet.app/tunelet.log"
mkdir -p "$out"
failed=0
pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; failed=1; }
shot() { screencapture -x "$out/$1.png" || true; }

echo "macOS $(sw_vers -productVersion) $(uname -m)"
swiftc -O "$here/macos-smoke.swift" -o "$out/ui" || exit 1
ui="$out/ui"

# --- signing: without this entitlement macOS blocks every Spotify command ---
codesign --verify --deep --strict "$app" && pass "signature is valid" || fail "signature is broken"
codesign -d --entitlements - --xml "$app" 2>/dev/null | grep -q "com.apple.security.automation.apple-events" \
  && pass "may ask to control Spotify" || fail "Apple Events entitlement is missing"

# --- the script that reads what's playing has to compile ---
brew install --cask spotify >/dev/null 2>&1
sed -n '/const READ: &str = r#"/,/"#;/p' "$here/../src-tauri/src/media.rs" | sed -e '1s/.*r#"//' -e '$s/"#;.*//' > "$out/read.applescript"
osacompile -o "$out/read.scpt" "$out/read.applescript" && pass "Spotify script compiles" || fail "Spotify script doesn't compile"

# --- the bubble shows up ---
open -a TextEdit; sleep 3
open -g "$app"
for _ in $(seq 20); do "$ui" bounds >/dev/null && break; sleep 1; done
sleep 3
read -r x y w h <<< "$("$ui" bounds)"
shot 1-bubble
if [ "$w" = none ] || [ -z "${h:-}" ]; then fail "no bubble on screen"; cat "$log"; exit 1; fi
pass "bubble is on screen (${w}x$h)"
grep -q "panel: ready" "$log" && pass "window set up" || fail "window setup didn't finish"

# --- clicking it opens the menu, without leaving the app you're in ---
osascript -e 'tell application "TextEdit" to activate'; sleep 1
before="$("$ui" front)"
"$ui" click $((x + w / 2)) $((y + h / 2)); sleep 2
read -r _ _ w2 _ <<< "$("$ui" bounds)"
shot 2-menu
[ "${w2:-0}" -gt "$w" ] 2>/dev/null && pass "click opens the menu (${w2} wide)" || fail "click did nothing (still ${w2:-?} wide)"
after="$("$ui" front)"
[ "$before" = "$after" ] && pass "$after stays the active app" || fail "active app changed from $before to $after"

# --- it has the keyboard: Esc closes the menu ---
"$ui" key 53; sleep 2
read -r _ _ w3 _ <<< "$("$ui" bounds)"
shot 3-closed
[ "${w3:-0}" = "$w" ] && pass "Esc closes the menu" || fail "Esc didn't close the menu (${w3:-?} wide)"

# --- with Spotify open, macOS must ask for permission, not refuse outright ---
open -g -a Spotify; sleep 12
shot 4-spotify
if grep -q -- "-1743" "$log"; then fail "macOS refused to let Tunelet control Spotify"; else pass "Spotify access not refused"; fi

pgrep -x tunelet >/dev/null && pass "still running" || fail "Tunelet crashed"
echo "--- tunelet.log"; cat "$log"; cp "$log" "$out/"
pkill -x tunelet
exit $failed
