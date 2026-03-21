#!/usr/bin/env bash
#
# install-launchagent.sh
#
# Installs the Fennec daemon as a macOS LaunchAgent so it starts
# automatically on login.
#
# Usage:
#   chmod +x scripts/install-launchagent.sh
#   ./scripts/install-launchagent.sh
#
set -euo pipefail

LABEL="com.fennec.daemon"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
PLIST_SRC="${SCRIPT_DIR}/com.fennec.daemon.plist"
PLIST_DST="${HOME}/Library/LaunchAgents/${LABEL}.plist"

# ---------------------------------------------------------------------------
# Resolve paths
# ---------------------------------------------------------------------------

NODE_PATH="$(command -v node)"
if [[ -z "${NODE_PATH}" ]]; then
  echo "Error: node not found on PATH." >&2
  exit 1
fi

DAEMON_ENTRY="${PROJECT_ROOT}/apps/daemon/dist/server.js"
if [[ ! -f "${DAEMON_ENTRY}" ]]; then
  echo "Error: Daemon entry point not found at ${DAEMON_ENTRY}" >&2
  echo "       Run: pnpm build --filter @fennec/daemon" >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# Unload existing agent (if any)
# ---------------------------------------------------------------------------

if launchctl list "${LABEL}" &>/dev/null; then
  echo "Unloading existing ${LABEL}..."
  launchctl unload "${PLIST_DST}" 2>/dev/null || true
fi

# ---------------------------------------------------------------------------
# Copy plist and replace placeholders
# ---------------------------------------------------------------------------

mkdir -p "${HOME}/Library/LaunchAgents"
cp "${PLIST_SRC}" "${PLIST_DST}"

sed -i '' "s|__NODE_PATH__|${NODE_PATH}|g"       "${PLIST_DST}"
sed -i '' "s|__DAEMON_ENTRY__|${DAEMON_ENTRY}|g" "${PLIST_DST}"
sed -i '' "s|__PROJECT_ROOT__|${PROJECT_ROOT}|g"  "${PLIST_DST}"

echo "Installed plist to ${PLIST_DST}"

# ---------------------------------------------------------------------------
# Load the agent
# ---------------------------------------------------------------------------

launchctl load -w "${PLIST_DST}"
echo "Loaded ${LABEL} via launchctl."

# ---------------------------------------------------------------------------
# Verify
# ---------------------------------------------------------------------------

sleep 2

if launchctl list "${LABEL}" &>/dev/null; then
  echo "LaunchAgent ${LABEL} is running."
else
  echo "Warning: LaunchAgent ${LABEL} does not appear to be running." >&2
  echo "         Check /tmp/fennec-daemon.log for errors." >&2
  exit 1
fi

echo "Done. The Fennec daemon will now start automatically on login."
echo "Logs: /tmp/fennec-daemon.log"
