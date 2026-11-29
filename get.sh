#!/usr/bin/env bash
# One command to get Morphix: installs git if needed, clones (or updates) the repo into ~/morphix
# and runs ./install.sh, which builds and starts it.
#   curl -fsSL https://raw.githubusercontent.com/JI-s-BS/morphix/main/get.sh | bash
# Options are passed to install.sh:  … | bash -s -- --ask   (or --user, --help)
set -euo pipefail

main() {
  local repo="${MORPHIX_REPO:-https://github.com/JI-s-BS/morphix.git}"
  local dir="${MORPHIX_DIR:-$HOME/morphix}"
  [[ "$(uname -s)" == Linux ]] || { echo "Morphix installs on Linux (use Docker elsewhere)." >&2; exit 1; }

  if ! command -v git >/dev/null 2>&1; then
    echo "Installing git…"
    local -a S=(); [[ "$(id -u)" -ne 0 ]] && S=(sudo)
    if command -v apt-get >/dev/null 2>&1; then "${S[@]}" apt-get update -qq && "${S[@]}" apt-get install -y -qq git
    elif command -v dnf >/dev/null 2>&1; then "${S[@]}" dnf install -y -q git
    elif command -v pacman >/dev/null 2>&1; then "${S[@]}" pacman -S --needed --noconfirm git
    else echo "Install git, then run this again." >&2; exit 1; fi
  fi

  if [[ -d "$dir/.git" ]]; then
    echo "Updating $dir"
    git -C "$dir" pull --ff-only --quiet
  elif [[ -e "$dir" ]]; then
    echo "$dir exists and isn't a Morphix clone; move it or set MORPHIX_DIR=/another/folder" >&2; exit 1
  else
    echo "Downloading Morphix into $dir"
    git clone --quiet "$repo" "$dir"
  fi

  cd "$dir"
  # Piped into bash, stdin is this script: give the installer the terminal for its questions.
  if { true </dev/tty; } 2>/dev/null; then exec ./install.sh "$@" </dev/tty
  else exec ./install.sh "$@"; fi
}

main "$@"
