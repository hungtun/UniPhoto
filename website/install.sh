#!/bin/bash
# UniPhoto one-line installer for macOS (Apple Silicon)
#
#   curl -fsSL https://uniphoto.vercel.app/install.sh | bash
#
# Why this exists: UniPhoto is not notarized by Apple yet. A .dmg downloaded
# with a browser carries the "downloaded from the Internet" quarantine flag,
# so macOS refuses to open it ("Not Opened"). Files fetched with curl carry no
# such flag, so the app installed by this script opens normally.
#
# What it does:
#   1. Reads the latest release from https://uniphoto.vercel.app/latest.json
#   2. Downloads the Apple Silicon .dmg from GitHub Releases
#   3. Copies UniPhoto.app into /Applications (or ~/Applications if
#      /Applications is not writable), replacing an older version
#   4. Opens UniPhoto
# Scan history and settings in ~/Library/Application Support are untouched.
#
# Options (environment variables):
#   UNIPHOTO_INSTALL_DIR=/path   install somewhere else
#   UNIPHOTO_NO_OPEN=1           don't launch the app afterwards

set -euo pipefail

MANIFEST_URL="https://uniphoto.vercel.app/latest.json"
RELEASE_PREFIX="https://github.com/hungtun/UniPhoto/releases/download/"

say() { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
fail() { printf '\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

main() {
  [ "$(uname -s)" = "Darwin" ] || fail "This installer is for macOS. On Windows, download the .exe from https://uniphoto.vercel.app"
  [ "$(uname -m)" = "arm64" ] || fail "UniPhoto currently supports Apple Silicon Macs (M1 or newer) only."

  say "Looking up the latest UniPhoto release…"
  local manifest url
  manifest="$(curl -fsSL "$MANIFEST_URL")" || fail "Could not reach $MANIFEST_URL"
  url="$(printf '%s' "$manifest" | grep -o '"browser_download_url": *"[^"]*_aarch64\.dmg"' | head -n 1 | sed -E 's/.*"(https:[^"]+)"$/\1/')"
  case "$url" in
    "$RELEASE_PREFIX"*.dmg) ;;
    *) fail "Unexpected download URL in release manifest: ${url:-<empty>}" ;;
  esac
  local version
  version="$(printf '%s' "$manifest" | grep -o '"tag_name": *"[^"]*"' | head -n 1 | sed -E 's/.*"(v[^"]+)"$/\1/')"

  local work mount
  work="$(mktemp -d "${TMPDIR:-/tmp}/uniphoto-install.XXXXXX")"
  mount="$work/mnt"
  mkdir -p "$mount"
  # Always unmount and clean up, even when something fails half-way.
  trap 'hdiutil detach -force "'"$mount"'" >/dev/null 2>&1 || true; rm -rf "'"$work"'"' EXIT

  say "Downloading UniPhoto ${version:-} …"
  curl -fL --progress-bar --retry 2 --connect-timeout 20 -o "$work/UniPhoto.dmg" "$url" \
    || fail "Download failed. Check your Internet connection and try again."

  say "Preparing the app…"
  hdiutil attach -nobrowse -readonly -noautoopen -mountpoint "$mount" "$work/UniPhoto.dmg" >/dev/null 2>&1 \
    || fail "Could not open the downloaded disk image."
  local src
  src="$(find "$mount" -maxdepth 1 -name '*.app' -print -quit)"
  [ -n "$src" ] || fail "No app found inside the disk image."

  local dest_dir="${UNIPHOTO_INSTALL_DIR:-/Applications}"
  if [ -z "${UNIPHOTO_INSTALL_DIR:-}" ] && [ ! -w "$dest_dir" ]; then
    dest_dir="$HOME/Applications"
  fi
  mkdir -p "$dest_dir"
  local dest="$dest_dir/UniPhoto.app"

  # Quit a running copy so its files can be replaced cleanly.
  if [ -z "${UNIPHOTO_INSTALL_DIR:-}" ] && pgrep -x UniPhoto >/dev/null 2>&1; then
    say "Closing the running UniPhoto…"
    osascript -e 'tell application "UniPhoto" to quit' >/dev/null 2>&1 || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      pgrep -x UniPhoto >/dev/null 2>&1 || break
      sleep 0.5
    done
  fi

  say "Installing to $dest_dir …"
  rm -rf "$dest"
  ditto "$src" "$dest" || fail "Could not copy UniPhoto into $dest_dir"
  xattr -dr com.apple.quarantine "$dest" 2>/dev/null || true

  say "UniPhoto ${version:-} is installed in $dest_dir"
  if [ -z "${UNIPHOTO_NO_OPEN:-}" ]; then
    open "$dest" || true
  fi
}

# Everything runs from main() so a partially downloaded script never executes.
main "$@"
