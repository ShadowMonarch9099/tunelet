#!/bin/bash
# Installs Spotify on a throwaway Mac (GitHub's) and checks that the script
# Tunelet reads the current song with (READ in media.rs) compiles against it.
# Usage: scripts/macos-spotify.sh [folder for output]
set -uo pipefail
out="${1:-smoke}"; here="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$out"
limit() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }

spotify=/Applications/Spotify.app
if [ ! -d "$spotify" ]; then
  HOMEBREW_NO_AUTO_UPDATE=1 limit 240 brew install --cask spotify 2>&1 | tail -15
fi
if [ ! -d "$spotify" ]; then echo "FAIL  Spotify didn't install"; exit 1; fi
# Nobody is here to answer "downloaded from the internet, open it?".
xattr -dr com.apple.quarantine "$spotify" 2>/dev/null
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$spotify"
echo "Spotify $(defaults read "$spotify/Contents/Info" CFBundleShortVersionString) ($(lipo -archs "$spotify/Contents/MacOS/Spotify"))"

sed -n '/const READ: &str = r#"/,/"#;/p' "$here/../src-tauri/src/media.rs" | sed -e '1s/.*r#"//' -e '$s/"#;.*//' > "$out/read.applescript"
if limit 60 osacompile -o "$out/read.scpt" "$out/read.applescript"; then
  echo "PASS  Spotify script compiles"
else
  echo "FAIL  Spotify script doesn't compile"
  echo "--- details"
  defaults read "$spotify/Contents/Info" OSAScriptingDefinition; defaults read "$spotify/Contents/Info" NSAppleScriptEnabled
  ls "$spotify/Contents/Resources" | grep -i sdef
  limit 30 sdef "$spotify" | grep -iE "player state|current track|<enumerator" | head
  limit 30 osascript -e 'id of application "Spotify"'
  exit 1
fi
