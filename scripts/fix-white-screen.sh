#!/usr/bin/env bash
# À lancer si Metro tourne déjà et l'écran est blanc (pas de log "Android Bundled").
set -euo pipefail

export PATH="${ANDROID_HOME:-$HOME/Android/Sdk}/platform-tools:$PATH"

adb wait-for-device
adb reverse tcp:8081 tcp:8081
adb reverse --list || true

# Reconnecter le dev client via localhost (tunnel USB)
adb shell am force-stop com.anonymous.ConnecteoAPP_v2.x0 2>/dev/null || true
adb shell am start -a android.intent.action.VIEW \
  -d 'exp+connecteoappv20://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081' \
  com.anonymous.ConnecteoAPP_v2.x0

echo "OK — l'app doit charger Metro via USB (127.0.0.1:8081)."
echo "Sur Metro tu dois voir : Android Bundled …"
