#!/bin/bash
set -eu
cd "$(dirname "$0")"
: "${JAVA_HOME:?Set JAVA_HOME to JDK 17}"
export PATH="$JAVA_HOME/bin:$PATH"
tools="${BUILD_TOOLS:?Set BUILD_TOOLS to Android build-tools 35}"
sdk="${ANDROID_JAR:?Set ANDROID_JAR to platform 35 android.jar}"
dir=$(mktemp -d)
mkdir "$dir/assets" "$dir/classes"
cp ../{index.html,leaflet.css,leaflet.js,LICENSE-leaflet,gps.js,voice.js,restaurants.js} "$dir/assets/"
"$tools/aapt2" compile --dir res -o "$dir/resources.zip"
"$tools/aapt2" link -I "$sdk" --manifest AndroidManifest.xml -A "$dir/assets" -o "$dir/app.apk" "$dir/resources.zip"
javac -source 8 -target 8 -bootclasspath "$sdk:$tools/core-lambda-stubs.jar" -d "$dir/classes" Guide.java
"$tools/d8" --min-api 26 --lib "$sdk" --output "$dir" "$dir"/classes/app/beachwood/localguide/*.class
(cd "$dir" && zip -q app.apk classes.dex)
"$tools/zipalign" -f 4 "$dir/app.apk" "$dir/aligned.apk"
configured_key=$(git config --local --get guide.signingKey 2>/dev/null || true)
key="${GUIDE_KEY:-${configured_key:-../.local/local-guide-test.p12}}"
mkdir -p "$(dirname "$key")"
if [ ! -f "$key" ]; then
 (umask 077; keytool -genkeypair -keystore "$key" -storepass android -alias guide -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Local Guide Test")
fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out ../LocalGuide.apk "$dir/aligned.apk"
"$tools/apksigner" verify --verbose ../LocalGuide.apk
"$tools/aapt" dump badging ../LocalGuide.apk | head -15
