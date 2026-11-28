#!/usr/bin/env bash
# Install Morphix from this clone:
#   git clone https://github.com/JI-s-BS/morphix.git && cd morphix && ./install.sh
# It asks a few questions (system or user install, a screen for the "connect here" page, port,
# PrusaSlicer, updates, your printer). Everything else, API keys included, is set up from your
# computer or phone on the setup page. Options: ./install.sh --help
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(git -C "$here" remote get-url origin 2>/dev/null || true)"
# The service account has no SSH keys: fetch updates over HTTPS.
[[ "$repo" =~ ^git@([^:]+):(.+)$ ]] && repo="https://${BASH_REMATCH[1]}/${BASH_REMATCH[2]}"
args=(--interactive)
[[ -n "$repo" ]] && args+=(--repo "$repo")
exec bash "$here/scripts/install/install.sh" "${args[@]}" "$@"
