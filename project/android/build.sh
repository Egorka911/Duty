#!/bin/bash
set -eu
cd "$(dirname "$0")"
: "${TOOLS:?}" "${PLATFORM:?}" "${STORE:?}" "${PASSFILE:?}"
mkdir -p out/{classes,dex}
"$TOOLS/aapt2" compile --dir res -o out/res.zip
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest AndroidManifest.xml -A assets -o out/base.apk out/res.zip
if [ -n "${ECJ:-}" ]; then
java -jar "$ECJ" -proc:none -1.8 -bootclasspath "$PLATFORM" -d out/classes src/MainActivity.java src/DayWidget.java
else
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLATFORM" -d out/classes src/MainActivity.java src/DayWidget.java
fi
"$TOOLS/d8" --min-api 26 --lib "$PLATFORM" --output out/dex $(find out/classes -name '*.class')
(cd out/dex && zip -q ../base.apk classes.dex)
"$TOOLS/zipalign" -f -p 4 out/base.apk out/aligned.apk
"$TOOLS/apksigner" sign --ks "$STORE" --ks-pass file:"$PASSFILE" --out out/Duty-Test.apk out/aligned.apk
"$TOOLS/apksigner" verify --verbose out/Duty-Test.apk
"$TOOLS/aapt2" dump badging out/Duty-Test.apk|head -14
