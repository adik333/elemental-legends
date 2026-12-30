#!/bin/sh
# Builds mig.apk without the Android SDK, from Ubuntu packages: aapt apksigner dalvik-exchange libandroid-23-java zipalign (and a JDK)
# usage: android/build.sh out.apk [key.jks]   A key is made when there is none. Keep it: only the same key can update an installed game.
set -e; here=$(cd "$(dirname "$0")" && pwd); web=$here/..; out=$(realpath -m "$1"); key=$(realpath -m "${2:-$here/mig.jks}"); t=$(mktemp -d); trap 'rm -rf "$t"' EXIT; jar=/usr/lib/android-sdk/platforms/android-23/android.jar
mkdir -p "$t/a/web" "$t/classes" "$t/res"; cp -r "$here/res/." "$t/res"; for f in index.html css js font icon manifest.webmanifest; do cp -r "$web/$f" "$t/a/web/"; done
mkdir -p "$t/res/mipmap-xxxhdpi" "$t/res/drawable-nodpi" "$t/res/drawable"; cp "$web/icon/icon-192.png" "$t/res/mipmap-xxxhdpi/icon.png"; cp "$web/icon/icon-mask-512.png" "$t/res/drawable-nodpi/face.png"
printf '<?xml version="1.0" encoding="utf-8"?>\n<inset xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@drawable/face" android:inset="14dp"/>\n' > "$t/res/drawable/front.xml"
javac -nowarn -Xlint:-options --release 8 -cp "$jar" -d "$t/classes" $(find "$here/src" -name '*.java') 2>&1 | grep -v "^Picked up" || true
( cd "$t" && dalvik-exchange --dex --min-sdk-version=24 --output=classes.dex classes 2>&1 | grep -v "^Picked up" || true ); test -s "$t/classes.dex"
aapt package -f -M "$here/AndroidManifest.xml" -S "$t/res" -A "$t/a" -I "$jar" -0 arsc -F "$t/raw.apk"; ( cd "$t" && aapt add raw.apk classes.dex >/dev/null )
zipalign -f 4 "$t/raw.apk" "$t/flat.apk"
[ -f "$key" ] || keytool -genkeypair -keystore "$key" -storepass migmig -alias mig -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Mig" 2>/dev/null
apksigner sign --ks "$key" --ks-pass pass:migmig --min-sdk-version 24 --out "$out" "$t/flat.apk" 2>&1 | grep -v "^Picked up" || true; rm -f "$out.idsig"; ls -l "$out"
