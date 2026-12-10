#!/usr/bin/env bash
# Restores the external tools used by the project without committing large binaries.
# Safe to re-run: existing files are kept.

set -euo pipefail

mkdir -p vendor/bin vendor/ytdlp

# 1) cloudflared for the public OBS tunnel
if [[ ! -x vendor/bin/cloudflared ]]; then
  echo "[1/3] Downloading cloudflared..."
  curl -fsSL --max-time 120 \
    -o vendor/bin/cloudflared \
    https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
  chmod +x vendor/bin/cloudflared
else
  echo "[1/3] cloudflared already present"
fi

# 2) yt-dlp Python module (code expects vendor/ytdlp/yt_dlp/__main__.py)
if [[ ! -f vendor/ytdlp/yt_dlp/__main__.py ]]; then
  echo "[2/3] Downloading yt-dlp source module..."
  TMP_TAR="$(mktemp)"
  if curl -fsSL --max-time 120 \
      -o "$TMP_TAR" \
      https://github.com/yt-dlp/yt-dlp/archive/refs/tags/2026.12.06.tar.gz; then
    tar -xzf "$TMP_TAR" -C vendor/ytdlp --strip-components=1
  else
    echo "Source tarball unavailable; installing yt-dlp via pip instead."
    python3 -m pip install --user --upgrade yt-dlp
    YTDLP_BIN="$(python3 -m site --user-base)/bin/yt-dlp"
    printf '\nYTDLP_PATH=%s\n' "$YTDLP_BIN" >> .env
  fi
  rm -f "$TMP_TAR"
else
  echo "[2/3] yt-dlp module already present"
fi

# 3) Chromium for browser-based reconnaissance
echo "[3/3] Checking Playwright Chromium..."
if ! node -e "
const { chromium } = require('playwright-core');
chromium.launch({ headless: true }).then(b => b.close()).then(() => process.exit(0)).catch(() => process.exit(1));
" >/dev/null 2>&1; then
  echo "Installing Chromium (this may take a while)..."
  npx --yes playwright-core install chromium || true
  if command -v sudo >/dev/null 2>&1; then
    sudo -n npx --yes playwright-core install-deps chromium >/dev/null 2>&1 || true
  fi
else
  echo "[3/3] Chromium already working"
fi

echo "Done. Run: npm run build && npm run start"
