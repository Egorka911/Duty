#!/bin/bash
set -eu
mv android/assets/demo.html android/assets/index.html
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export STORE="$tmp/test.p12" PASSFILE="$tmp/password"
openssl rand -hex 32 > "$PASSFILE"
keytool -genkeypair -storetype PKCS12 -keystore "$STORE" -alias duty -storepass:file "$PASSFILE" -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Duty Test"
bash android/build.sh
