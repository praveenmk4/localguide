#!/bin/bash
set -eu
cd "$(dirname "$0")"
out=$(mktemp -d)
cp ../{index.html,gps.js,voice.js,restaurants.js,leaflet.css,leaflet.js,LICENSE-leaflet} login.html login.js _worker.js _headers "$out/"
if [ -f LocalGuide.apk ]; then cp LocalGuide.apk "$out/"; fi
sed -i '' 's|<nav></nav>|<button id="logout">Sign out</button><nav></nav>|' "$out/index.html"
cat >> "$out/gps.js" <<'JS'
document.getElementById('logout').onclick=async()=>{
 window.guideStop()
 const response=await fetch('/auth/logout',{method:'POST'})
 if(response.ok)location.replace('/')
}
JS
echo "$out"
