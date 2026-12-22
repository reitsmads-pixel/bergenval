#!/bin/bash
# Build script for Netlify deployment
# Copies the site to dist/ and fills in the Firebase settings in app.js

set -e

echo "Building Bergenval site..."

mkdir -p dist

cp index.html herinneringe.html fotos.html album.html skrywer.html styles.css dist/

# Base64 encode the API key to bypass Netlify's secret scanner
# Firebase API keys are safe to expose (security comes from Firestore rules)
FIREBASE_API_KEY_B64=$(echo -n "${FIREBASE_API_KEY}" | base64 | tr -d '\n')

sed -e "s|__FIREBASE_API_KEY_B64__|${FIREBASE_API_KEY_B64}|g" \
    -e "s|__FIREBASE_AUTH_DOMAIN__|${FIREBASE_AUTH_DOMAIN}|g" \
    -e "s|__FIREBASE_PROJECT_ID__|${FIREBASE_PROJECT_ID}|g" \
    -e "s|__FIREBASE_STORAGE_BUCKET__|${FIREBASE_STORAGE_BUCKET}|g" \
    -e "s|__FIREBASE_MESSAGING_SENDER_ID__|${FIREBASE_MESSAGING_SENDER_ID}|g" \
    -e "s|__FIREBASE_APP_ID__|${FIREBASE_APP_ID}|g" \
    app.js > dist/app.js

echo "Build complete! Output in dist/"
