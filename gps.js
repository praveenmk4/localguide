const gps=$('#gps'), statusLine=$('#status'), preview=$('#preview')
const mile=1609.344, radius=2*mile
let outings=[],outReq,outStatus="",lastFix=0,resumeGPS=false
let watch=null, position, dot, accuracyRing, active, lastSearch, request, extra=[], lookupMessage='', session=0
const local=markers.map((marker,i)=>({marker,i,name:stops[i][0]}))
const attraction=$('#attraction')
let nearbyRows=[]
function filterAttractions(){
 const query=attraction.value.trim().toLowerCase()
 const live=!!position
 const rows=live?nearbyRows:local
 const matches=rows.filter(p=>{
  const kind=p.i!=null?stops[p.i][2]:p.kind||p.story.slice(0,220)
  return (p.name+' '+kind).toLowerCase().replaceAll('_',' ').includes(query)
 })
 $('#matches').textContent=(query?matches.length+' matches · ':'')+(live?'Within 2 miles':'Beachwood samples · Use GPS for nearby places')
 if(live)suggestions(matches,p=>p.name+(p.kind?' · '+p.kind:''),p=>position.distanceTo(p.marker.getLatLng()),pickPlace)
 else local.forEach(p=>$('nav').children[p.i].hidden=!matches.includes(p))
}
attraction.oninput=filterAttractions

// Requests cover 3550 m. Reuse within 200 m leaves room for coordinate rounding.
const cache=[], cooldown=new Map()
async function nearbyData(kind,origin,url,signal){
 const now=Date.now(), provider=kind
 const hit=cache.find(e=>e.kind===kind&&now-e.time<1800000&&origin.distanceTo(e.origin)<=200)
 if(hit&&now-hit.time<900000)return {data:hit.data,cached:true}
 try{
  if(now<cooldown.get(provider))throw Error('Cooling down')
  let r
  if(location.protocol==='https:'){
   // 0.004 degree grid, at most 315 m to center. 3800 m covers this
   // displacement plus 200 m of local movement and a two-mile search.
   const cell=[origin.lat,origin.lng].map(n=>Math.round(n*250)).join('/')
   try{r=await fetch('/api/nearby/'+kind+'/'+cell,{signal,credentials:'omit'})}
   catch(err){if(signal.aborted)throw err}
  }
  if(kind==='places'&&location.protocol==='https:'&&(!r||!r.ok&&![429,503].includes(r.status)))throw Error('Attractions unavailable')
  if(!r||[404,502,504].includes(r.status))r=await fetch(url,{signal})
  if(r.status===429||r.status===503){
   const retry=r.headers?.get('Retry-After')
   const delay=Number(retry)*1000||Date.parse(retry)-Date.now()||60000
   cooldown.set(provider,Date.now()+Math.max(1000,delay))
  }
  if(!r.ok)throw Error('Service unavailable')
  const data=await r.json()
  if(data.error||data.remark||(kind==='wiki'?!data.query&&!('batchcomplete' in data):!Array.isArray(data.elements)))throw Error('Incomplete response')
  if(signal.aborted)throw Error('Cancelled')
  cache.unshift({kind,origin:L.latLng(+origin.lat.toFixed(3),+origin.lng.toFixed(3)),time:Date.now(),data})
  if(cache.length>24)cache.pop()
  return {data,cached:r.headers?.get("X-Guide-Cache")==="HIT"}
 }catch(error){
  if(hit)return {data:hit.data,cached:true,stale:true}
  throw error
 }
}
function centerGPS(){
 if(!position)return
 const offset=preview.hidden?0:Math.min(map.getSize().y*.25,preview.offsetHeight/2+15)
 map.setView(map.unproject(map.project(position,13).add([0,offset]),13),13,{animate:false})
}
function clearExtra(){
 request?.abort()
 request=null
 lastSearch=null
 extra.forEach(place=>place.marker.remove())
 extra=[]
 lookupMessage=''
}
function stopGPS(message='GPS off · Automatic previews within 2 miles'){
 resumeGPS=false
 clearOutings()
 narration.stop()
 pinned=null
 session++
 if(watch!==null) navigator.geolocation.clearWatch(watch)
 watch=null
 dot?.remove()
 accuracyRing?.remove()
 dot=accuracyRing=position=active=null
 clearExtra()
 gps.textContent='Use live GPS'
 gps.setAttribute('aria-pressed','false')
 statusLine.textContent=message

 $('#nearby').replaceChildren()
 markers.forEach(m=>m.addTo(map))
 $('nav').hidden=false
 nearbyRows=[]
 cache.length=0
 filterAttractions()
 select(0)
 statusLine.textContent=message
}
function showArticle(place){
 const {name,story,url,marker}=place
 showRestaurants(marker.getLatLng(),name)
 const {lat,lng}=marker.getLatLng()
 preview.hidden=false
 preview.innerHTML='<small>Nearby · Wikipedia</small><h2></h2><p></p><strong>Read the story →</strong>'
 preview.querySelector('h2').textContent=name
 preview.querySelector('p').textContent=story.length>145?story.slice(0,142)+'…':story
 const article=$('article')
 article.innerHTML='<small>Nearby · Wikipedia</small><h2></h2><p></p><footer><a>Apple Maps ↗</a><a>Google Maps ↗</a></footer><a>Wikipedia contributors ↗</a> · <a>CC BY-SA ↗</a>'
 article.querySelector('h2').textContent=name
 article.querySelector('p').textContent=story
 if(place.kind){
  for(const root of [preview,article])root.querySelector('small').textContent=place.kind+' · OpenStreetMap'
  preview.querySelector('strong').textContent='Details & directions →'
  article.querySelectorAll('a')[2].textContent='OpenStreetMap contributors'
  article.querySelectorAll('a')[3].textContent='ODbL'
 }
 const links=['https://maps.apple.com/?ll='+lat+','+lng+'&q='+encodeURIComponent(name),'https://www.google.com/maps/search/?api=1&query='+lat+','+lng,url,place.kind?'https://www.openstreetmap.org/copyright':'https://creativecommons.org/licenses/by-sa/4.0/']
 article.querySelectorAll('a').forEach((a,i)=>{a.href=links[i];a.target='_blank';a.rel='noopener'})
}
function update(){

 if(!position||dialog.open)return
 const distance=p=>position.distanceTo(p.marker.getLatLng())
 const stories=local.concat(extra)
 const places=stories.concat(outings.filter(o=>!stories.some(p=>duplicate(p,o.name,o.marker.getLatLng())))).sort((a,b)=>distance(a)-distance(b))
 nearbyRows=places.filter(p=>distance(p)<=radius)
 filterAttractions()
 markers.forEach(m=>{if(position.distanceTo(m.getLatLng())>radius)m.remove();else if(!map.hasLayer(m))m.addTo(map)})
 let next=places[0]
 // Keep the current story through small changes in GPS accuracy.
 if(places.includes(active)&&distance(active)<=radius&&distance(active)<distance(next)+30)next=active
 if(pinned)next=places.find(p=>p.name===pinned.place.name&&distance(p)<=radius)||next
 const meters=Math.round(distance(next))
 extra.concat(outings).forEach(p=>{if(!places.includes(p)||distance(p)>radius)p.marker.remove();else if(!map.hasLayer(p.marker))p.marker.addTo(map)})
 if(distance(next)>radius)next=null
 statusLine.textContent=(next?'Live · '+next.name+' · '+(meters/mile).toFixed(2)+' mi away':'Live · No known stops within 2 miles')+lookupMessage+outStatus
 if(!next)showRestaurants(position,"your location")
 if(active!==next){
  active=next
  if(next?.i!=null)select(next.i,true)
  else{
   document.querySelectorAll('.active').forEach(el=>el.classList.remove('active'))
   if(next)showArticle(next)
   else preview.hidden=true
  }
 }
 narration.follow(next)
 centerGPS()
}
async function discover(){
 if(document.hidden||!position||lastSearch&&position.distanceTo(lastSearch)<200)return
 request?.abort()
 const controller=request=new AbortController()
 const origin=lastSearch=position
 discoverOutings(origin)
 lookupMessage=' · Looking up history…'
 update()
 const params=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'geosearch',ggscoord:position.lat.toFixed(3)+'|'+position.lng.toFixed(3),ggsradius:3550,ggslimit:15,prop:'coordinates|extracts',exintro:1,explaintext:1,exlimit:15})
 try{
  const {data,stale}=await nearbyData('wiki',origin,'https://en.wikipedia.org/w/api.php?'+params,controller.signal)
  if(request!==controller)return

  clearExtra()
  if(stale)lookupMessage=" · Saved history"
  lastSearch=origin
  for(const page of Object.values(data.query?.pages||{})){
   const point=page.coordinates?.[0],story=page.extract?.trim()
   if(!point||!story||school(page.title,story)||!(/building|museum|church|temple|synagogue|house|park|garden|beach|zoo|aquarium|gallery|trail|arena|attraction|tower|historic|library|station|theat[er]|hotel|monument|memorial|landmark|fortress|battlefield|cemetery|archaeological|hall|castle|mosque|cathedral|stadium|factory|mall/i.test(story.slice(0,450))))continue
   const ll=L.latLng(point.lat,point.lon)
   
   if(local.some(p=>p.name===page.title||ll.distanceTo(p.marker.getLatLng())<35))continue
   const marker=L.circleMarker(ll,{radius:8,color:'white',fillColor:'#b44c26',fillOpacity:1})
   const place={marker,name:page.title,story,url:'https://en.wikipedia.org/?curid='+page.pageid}
   extra.push(place)
   marker.on('click',()=>pickPlace(place))
  }
 }catch(error){
  if(request!==controller)return
  lookupMessage=' · Wikipedia unavailable'
 }
 update()
}

gps.onclick=()=>watch!==null?stopGPS():startGPS()
function startGPS(){
 if(watch!==null)navigator.geolocation.clearWatch(watch)
 lastFix=Date.now()
 if(!navigator.geolocation||!isSecureContext)return stopGPS('Location unavailable. Open in a browser with location support over HTTPS or localhost.')
 const id=++session
 gps.textContent='Stop GPS'
 gps.setAttribute('aria-pressed','true')
 statusLine.textContent='Waiting for your location…'
 try{
  watch=navigator.geolocation.watchPosition(({coords})=>{
   if(id!==session)return
   if(coords.accuracy>500){statusLine.textContent='Waiting for a more accurate location…';return}
   lastFix=Date.now()
   const fix=L.latLng(coords.latitude,coords.longitude)
   if(pinned&&pinned.from.distanceTo(fix)>200)pinned=null
   position=fix
   if(!dot){
    accuracyRing=L.circle(position,{weight:1,interactive:false}).addTo(map)
    dot=L.circleMarker(position,{radius:9,weight:3,color:'white',fillColor:'#1267db',fillOpacity:1,interactive:false}).addTo(map)
   }
   dot.setLatLng(position)
   accuracyRing.setLatLng(position).setRadius(coords.accuracy)
   if(dialog.open)centerGPS()
   update()
   discover()
  },error=>{
   if(id!==session)return
   if(error.code===1){

    if(window.GuideVoice)return stopGPS('Allow precise location in Android Settings → Apps → Local Guide → Permissions → Location, then retry.')
    const policy=document.permissionsPolicy||document.featurePolicy
    const reason=policy?.allowsFeature('geolocation')===false?'This browser view blocks geolocation.': 'Location blocked. '+error.message
    stopGPS(reason+' Allow location for this site in your browser and device settings, then retry.')
   }
   else statusLine.textContent='Location unavailable · Retrying…'
  },{enableHighAccuracy:true,maximumAge:0,timeout:20000})
 }catch{stopGPS('Location unavailable in this browser.')}
}
dialog.onclose=()=>{if(position)update();else if(watch===null&&preview.querySelector('small').textContent.includes('Wikipedia'))select(0)}
map.on('resize',()=>position?centerGPS():fit())
window.addEventListener('pagehide',suspendGuide)
window.addEventListener('pageshow',resumeGuide)

function suggestions(rows,name,dist,pick){
 const list=$('#nearby')
 list.replaceChildren()
 $('nav').hidden=true
 for(const row of rows){
  const b=document.createElement('button')
  b.textContent=name(row)+' · '+(dist(row)/mile).toFixed(2)+' mi'
  b.onclick=()=>pick(row)
  list.append(b)
 }
}
let pinned=null, search=null
const dining=L.layerGroup().addTo(map)
function pickPlace(place){
 pinned={place,from:position}
 update()
 dialog.showModal()
}
function renderRestaurants(rows,source){
 const {origin,name}=search
 const dist=r=>origin.distanceTo([r[1],r[2]])
 const nearby=rows.filter(r=>dist(r)<=radius).sort((a,b)=>dist(a)-dist(b))
 dining.clearLayers()
 const panel=document.createElement('div')
 const heading=document.createElement('h3')
 heading.textContent='Restaurants near '+name
 const note=document.createElement('span')
 note.textContent=nearby.length+' within 2 miles · '+source
 panel.append(heading,note)
 for(const row of nearby){
  const [title,lat,lng,cuisine,address,id]=row
  const item=document.createElement('details')
  item.innerHTML='<summary><b></b></summary><span></span><footer><a target="_blank" rel="noopener">Apple Maps ↗</a><a target="_blank" rel="noopener">Google Maps ↗</a></footer><a target="_blank" rel="noopener">OpenStreetMap ↗</a>'
  item.querySelector('summary').append(title)
  item.querySelector('b').textContent=(dist(row)/mile).toFixed(2)+' mi'
  item.querySelector('span').textContent=[cuisine,address].filter(Boolean).join(' · ')||'Restaurant'
  const links=['https://maps.apple.com/?daddr='+lat+','+lng,'https://www.google.com/maps/dir/?api=1&destination='+lat+','+lng,'https://www.openstreetmap.org/'+id]
  item.querySelectorAll('a').forEach((a,i)=>a.href=links[i])
  panel.append(item)
  const tooltip=document.createElement('b')
  tooltip.textContent=title
  L.circleMarker([lat,lng],{radius:5,weight:1,color:'white',fillColor:'#b44c26',fillOpacity:1}).addTo(dining).bindTooltip(tooltip).on('click',()=>{
   item.open=true
   item.scrollIntoView({block:'nearest'})
  })
 }
 const [side,detail]=document.querySelectorAll('.eats')
 side.replaceChildren(panel)
 detail.replaceChildren(panel.cloneNode(true))
}
async function showRestaurants(origin,name,force=false){
 if(!force&&search?.name===name&&search.origin.distanceTo(origin)<200)return
 search?.controller.abort()
 const controller=new AbortController()
 search={origin,name,controller}
 renderRestaurants(restaurants,'Checking live listings…')
 const query='[out:json][timeout:25];nwr["amenity"="restaurant"]["name"](around:3550,'+origin.lat.toFixed(3)+','+origin.lng.toFixed(3)+');out center;'
 const timer=setTimeout(()=>controller.abort(),35000)
 try{
  const {data,cached,stale}=await nearbyData("food",origin,'https://overpass.kumi.systems/api/interpreter?'+new URLSearchParams({data:query}),controller.signal)
  if(search.controller!==controller)return

  const rows=data.elements.map(e=>{
   const pt=e.center||e,t=e.tags
   return [t.name,pt.lat,pt.lon,t.cuisine?.replaceAll('_',' '),[t['addr:housenumber'],t['addr:street'],t['addr:city']].filter(Boolean).join(' '),e.type+'/'+e.id]
  }).filter(r=>Number.isFinite(r[1])&&Number.isFinite(r[2]))
  renderRestaurants(rows,stale?'Saved results · refresh unavailable':cached?'Cached OpenStreetMap':'OpenStreetMap')
 }catch{
  if(search.controller===controller)renderRestaurants(restaurants,'Live search unavailable · Saved Beachwood listings only')
 }finally{clearTimeout(timer)}
}
select(0)
filterAttractions()
if(window.GuideVoice?.locationAllowed?.())gps.click()
else navigator.permissions?.query({name:'geolocation'}).then(p=>{
 if(p.state==='granted'&&watch===null&&session===0)gps.click()
}).catch(()=>{})
document.addEventListener('visibilitychange',()=>document.hidden?suspendGuide():resumeGuide())
function suspendGuide(){
 if(watch===null)return
 resumeGPS=true
 session++
 navigator.geolocation.clearWatch(watch)
 watch=null
 position=null
 dot?.remove()
 accuracyRing?.remove()
 dot=accuracyRing=null
 clearExtra()
 clearOutings()
 search?.controller.abort()
 search=null
 dining.clearLayers()
 $('#nearby').replaceChildren()
 preview.hidden=true
 for(const section of document.querySelectorAll('.eats'))section.replaceChildren()
 narration.stop()
 active=null
 pinned=null
}
function resumeGuide(){
 if(!resumeGPS||document.hidden)return
 resumeGPS=false
 startGPS()
}
window.guidePause=suspendGuide
window.guideResume=resumeGuide
setInterval(()=>{
 if(!document.hidden&&watch!==null&&Date.now()-lastFix>45000)startGPS()
},15000)
setInterval(()=>{
 if(document.hidden||dialog.open)return
 if(position){lastSearch=null;discover()}
 if(search)showRestaurants(search.origin,search.name,true)
},300000)

window.guideStop=()=>{
 narration.stop()
 resumeGPS=false
 if(watch!==null)stopGPS()
}

function school(name,intro=''){
 return /\b(schools?|academy|college|university|kindergarten|preschool|schoolhouse)\b/i.test(name)||
 /\bis (?:an? |the )?[^.]{0,85}\b(school|academy|college|university)\b/i.test(intro.split('. ')[0])
}
function duplicate(p,name,ll){
 return p.name.toLowerCase()===name.toLowerCase()&&ll.distanceTo(p.marker.getLatLng())<500
}
function clearOutings(){
 outReq?.abort()
 outReq=null
 outings.forEach(p=>p.marker.remove())
 outings=[]
 outStatus=''
}
async function discoverOutings(origin){
 outReq?.abort()
 const ctl=outReq=new AbortController()
 const around='(around:3550,'+origin.lat.toFixed(3)+','+origin.lng.toFixed(3)+')'
 const groups={
  tourism:'attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park',
  leisure:'park|garden|nature_reserve|bowling_alley|water_park|amusement_arcade',
  amenity:'cinema|theatre|arts_centre|cafe|ice_cream|marketplace|music_venue',
  shop:'mall',historic:'castle|monument|memorial|ruins|archaeological_site'
 }
 const query='[out:json][timeout:20];('+Object.entries(groups).map(([key,values])=>
  'nwr["name"]["'+key+'"~"^('+values+')$"]'+around+';').join('')+');out center;'
 const timeout=setTimeout(()=>ctl.abort(),28000)
 try{
  const {data,cached,stale}=await nearbyData("places",origin,'https://overpass.kumi.systems/api/interpreter?'+new URLSearchParams({data:query}),ctl.signal)
  if(ctl!==outReq)return

  const found=[]
  for(const item of data.landmarks||[]){
   if(school(item.name))continue
   const marker=L.circleMarker([item.lat,item.lon],{radius:7,color:'white',fillColor:'#137469',fillOpacity:1})
   const place={name:item.name,marker,story:item.description||'Nearby landmark. Open Wikipedia for more information.',url:'https://en.wikipedia.org/?curid='+item.id}
   marker.on('click',()=>pickPlace(place))
   found.push(place)
  }
  for(const el of data.elements){
   const t=el.tags,pt=el.center||el
   if(!t?.name||school(t.name)||['private','no'].includes(t.access)||!Number.isFinite(pt.lat)||!Number.isFinite(pt.lon))continue
   const ll=L.latLng(pt.lat,pt.lon)
   if(found.some(p=>duplicate(p,t.name,ll)))continue
   const key=Object.keys(groups).find(k=>groups[k].split('|').includes(t[k]))
   if(!key)continue
   const kind=t[key].replaceAll('_',' ')
   const address=[t['addr:housenumber'],t['addr:street'],t['addr:city']].filter(Boolean).join(' ')
   const marker=L.circleMarker(ll,{radius:7,color:'white',fillColor:'#137469',fillOpacity:1})
   const place={name:t.name,marker,kind,story:t.description||'Nearby '+kind+(address?' at '+address:'')+'.',url:'https://www.openstreetmap.org/'+el.type+'/'+el.id}
   marker.on('click',()=>pickPlace(place))
   found.push(place)
  }
  clearOutings()
  outings=found
  if(cached)outStatus=stale?" · Saved attractions · refresh unavailable":" · Cached attractions"
  if(data.landmarks)outStatus+=' · Wikipedia landmarks only'
 }catch{
  if(ctl!==outReq)return
  outStatus=' · Attraction search unavailable'
 }finally{clearTimeout(timeout)}
 update()
}
