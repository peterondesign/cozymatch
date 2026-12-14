#!/usr/bin/env bash
set -euo pipefail

# Build, archive, and upload Cozy Matcha Café to App Store Connect.
#
# Option A (recommended, headless via App Store Connect API Key):
#   ASC_ISSUER_ID="<your-issuer-uuid>" bash scripts/ios-release.sh
#   (defaults to ASC_KEY_ID=ZFP87PA3WN and ASC_KEY_PATH=$HOME/Downloads/AuthKey_ZFP87PA3WN.p8)
#
# Option B (using signed-in Apple Account in Xcode -> Settings -> Accounts):
#   bash scripts/ios-release.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

ARCHIVE_PATH="${ARCHIVE_PATH:-/tmp/CozyMatchaCafe.xcarchive}"
EXPORT_PATH="${EXPORT_PATH:-/tmp/CozyMatchaCafe-export}"
ASC_KEY_ID="${ASC_KEY_ID:-ZFP87PA3WN}"
ASC_KEY_PATH="${ASC_KEY_PATH:-$HOME/Downloads/AuthKey_${ASC_KEY_ID}.p8}"
ASC_ISSUER_ID="${ASC_ISSUER_ID:-}"

AUTH_ARGS=()
if [[ -n "$ASC_ISSUER_ID" ]]; then
  if [[ ! -f "$ASC_KEY_PATH" ]]; then
    echo "Error: ASC API key not found at $ASC_KEY_PATH" >&2
    exit 1
  fi
  AUTH_ARGS=(
    -authenticationKeyPath "$ASC_KEY_PATH"
    -authenticationKeyID "$ASC_KEY_ID"
    -authenticationKeyIssuerID "$ASC_ISSUER_ID"
  )
  echo "Using App Store Connect API Key $ASC_KEY_ID"
else
  echo "ASC_ISSUER_ID not set — using signed-in Xcode Apple Account for provisioning & upload."
fi

echo "==> 1/3 Building web bundle and syncing Capacitor iOS..."
npm run ios:build
find ios/App/App/public -name '.DS_Store' -delete 2>/dev/null || true

echo "==> 2/3 Archiving Release build for generic/platform=iOS..."
rm -rf "$ARCHIVE_PATH" "$EXPORT_PATH"
xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE_PATH" \
  -allowProvisioningUpdates \
  ${AUTH_ARGS[@]+"${AUTH_ARGS[@]}"} \
  archive

echo "==> 3/3 Exporting & uploading to App Store Connect..."
xcodebuild \
  -exportArchive \
  -archivePath "$ARCHIVE_PATH" \
  -exportPath "$EXPORT_PATH" \
  -exportOptionsPlist ios/App/ExportOptions.plist \
  -allowProvisioningUpdates \
  ${AUTH_ARGS[@]+"${AUTH_ARGS[@]}"}

echo "✅ Build uploaded to App Store Connect! Open https://appstoreconnect.apple.com to attach the build and submit for review."
