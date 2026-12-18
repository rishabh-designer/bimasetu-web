#!/bin/sh
# Writes the runtime config the app reads before it starts (see src/utils/runtime-config.ts).
set -e
cat > /usr/share/nginx/html/config.js <<CONFIG
window.__RUNTIME_CONFIG__ = {
  VITE_API_BASE_URL: '${VITE_API_BASE_URL}',
};
CONFIG
