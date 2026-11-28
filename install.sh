#!/usr/bin/env bash
# Install Morphix from this clone:
#   git clone https://github.com/JI-s-BS/morphix.git && cd morphix && ./install.sh
# If this machine isn't online yet it helps you join Wi-Fi; everything else is automatic. A screen
# on it shows the address + QR code, and you finish on your computer or phone: admin password,
# printer, API keys. Every question instead: ./install.sh --ask   All options: ./install.sh --help
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(git -C "$here" remote get-url origin 2>/dev/null || true)"
# The service account has no SSH keys: fetch updates over HTTPS.
[[ "$repo" =~ ^git@([^:]+):(.+)$ ]] && repo="https://${BASH_REMATCH[1]}/${BASH_REMATCH[2]}"
args=(--interactive)
[[ -n "$repo" ]] && args+=(--repo "$repo")
exec bash "$here/scripts/install/install.sh" "${args[@]}" "$@"
