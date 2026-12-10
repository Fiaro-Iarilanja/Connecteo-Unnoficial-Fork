#!/usr/bin/env bash
# Force Metro to be reachable over USB even when phone Wi‑Fi ≠ PC network.
# Without this, Expo opens http://<PC-LAN-IP>:8081 → white screen, zero logs.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

# Advertise localhost to the device; adb reverse tunnels it to the PC Metro.
export REACT_NATIVE_PACKAGER_HOSTNAME=127.0.0.1

if ! command -v adb >/dev/null 2>&1; then
  echo "adb introuvable. Installe Android platform-tools / ANDROID_HOME."
  exit 1
fi

echo "→ Attente d'un appareil Android (USB + débogage)…"
adb wait-for-device

if ! adb devices | grep -q $'\tdevice$'; then
  echo "Aucun appareil 'device'. Vérifie le câble / autorise le débogage USB."
  adb devices -l
  exit 1
fi

echo "→ Tunnel USB Metro : adb reverse tcp:8081 tcp:8081"
adb reverse tcp:8081 tcp:8081
adb reverse --list || true

echo "→ Lancement : npx expo run:android $*"
exec npx expo run:android "$@"
