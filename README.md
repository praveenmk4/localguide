# localguide

Local Guide finds nearby historical places and restaurants within two miles, with optional spoken narration. It includes a browser app and an Android WebView wrapper with native text-to-speech.

## Run locally

Run `python3 -m http.server 8765 --bind 127.0.0.1` from the repository root and open [Local Guide](http://127.0.0.1:8765/). Grant location permission for live discovery. Keep the app open during a walk.

## Build an Android test APK

Install JDK 17, Android SDK Platform 35, Build Tools 35.0.0 and zip. Set JAVA_HOME and ANDROID_HOME, then run the following in Bash.

```bash
export BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
./android/build.sh
```

The script creates LocalGuide.apk for Android 8.0 or newer. It generates a local test key under .local with a public test password. Keep the same key to install updates over a previous test build. Use a separate secure signing process for production.

## Data and privacy

Live GPS sends approximate coordinates to Wikipedia for nearby articles. Map views and restaurant searches use OpenStreetMap tiles and Overpass. Live services require internet access and may be rate limited. The bundled restaurant snapshot covers the Beachwood, Ohio area.

Map and restaurant data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Article excerpts are credited in the app to Wikipedia contributors under [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). Leaflet is distributed under [its own license](LICENSE-leaflet).

## Releases

See [the changelog](CHANGELOG.md) and [release workflow](AGENTS.md). The bundled Android build requires an APK update for any shipped change. Use the same signing key for upgrades. Set GUIDE_KEY to its absolute path or configure guide.signingKey in local Git settings.

The cloud directory is work in progress. It requires a production Pages hostname, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Only deploy the output of cloud/prepare.sh after configuration and integration testing. Never publish the repository root.

## Public beta

Cloudflare Workers Builds tracks main. Wrangler runs bash cloud/prepare.sh and publishes only the static files in dist. Compare /revision.txt to the main commit after deployment. No authentication service or APK is part of this deployment. The earlier auth prototype is inactive.

See [release readiness and field tests](LAUNCH.md).

## Shared discovery cache

The Worker only handles /api/nearby/* requests. Each provider query uses a rounded 0.004-degree cell. Successful results are shared for up to 900 seconds in one Cloudflare data center. Cache hits still count toward Worker requests. X-Guide-Cache reports HIT, MISS or BYPASS. A cold cache can result in concurrent upstream requests. The browser keeps its own shorter-distance cache and filters results to two miles. No user IDs or cookies enter cache keys. The public endpoint can consume the free quota, so monitor usage before expanding the beta.
