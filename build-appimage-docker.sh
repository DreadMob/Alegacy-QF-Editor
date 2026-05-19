#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="${SCRIPT_DIR}"
IMAGE_NAME="alegacy-qf-editor-appimage-builder:22.04"

docker build -f "${PROJECT_ROOT}/Dockerfile.appimage" -t "${IMAGE_NAME}" "${PROJECT_ROOT}"

docker run --rm \
  -v "${PROJECT_ROOT}:/app" \
  -w /app \
  "${IMAGE_NAME}" \
  bash -lc "source /root/.nvm/nvm.sh && npm ci && NO_STRIP=true npx tauri build --bundles appimage"
