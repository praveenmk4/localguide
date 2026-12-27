const gps=$('#gps'), statusLine=$('#status'), preview=$('#preview')
const mile=1609.344, radius=2*mile
let watch=null, position, dot, accuracyRing, active, lastSearch, request, extra=[], lookupMessage='', session=0
const local=markers.map((marker,i)=>({marker,i,name:stops[i][0]}))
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
 const links=['https://maps.apple.com/?ll='+lat+','+lng+'&q='+encodeURIComponent(name),'https://www.google.com/maps/search/?api=1&query='+lat+','+lng,url,'https://creativecommons.org/licenses/by-sa/4.0/']
 article.querySelectorAll('a').forEach((a,i)=>{a.href=links[i];a.target='_blank';a.rel='noopener'})
}
function update(){

 if(!position||dialog.open)return
 const distance=p=>position.distanceTo(p.marker.getLatLng())
 const places=local.concat(extra).sort((a,b)=>distance(a)-distance(b))
 suggestions(places.filter(p=>distance(p)<=radius),p=>p.name,distance,pickPlace)
 markers.forEach(m=>{if(position.distanceTo(m.getLatLng())>radius)m.remove();else if(!map.hasLayer(m))m.addTo(map)})
 let next=places[0]
 // Keep the current story through small changes in GPS accuracy.
 if(places.includes(active)&&distance(active)<=radius&&distance(active)<distance(next)+30)next=active
 if(pinned)next=places.find(p=>p.name===pinned.place.name&&distance(p)<=radius)||next
 const meters=Math.round(distance(next))
 extra.forEach(p=>{if(distance(p)>radius)p.marker.remove();else if(!map.hasLayer(p.marker))p.marker.addTo(map)})
 if(distance(next)>radius)next=null
 statusLine.textContent=(next?'Live · '+next.name+' · '+(meters/mile).toFixed(2)+' mi away':'Live · No known stops within 2 miles')+lookupMessage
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
 lookupMessage=' · Looking up history…'
 update()
 const params=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'geosearch',ggscoord:position.lat.toFixed(3)+'|'+position.lng.toFixed(3),ggsradius:3550,ggslimit:15,prop:'coordinates|extracts',exintro:1,explaintext:1,exlimit:15})
 try{
  const response=await fetch('https://en.wikipedia.org/w/api.php?'+params,{signal:controller.signal})
  const data=await response.json()
  if(request!==controller)return
  if(!response.ok||data.error)throw Error()
  clearExtra()
  lastSearch=origin
  for(const page of Object.values(data.query?.pages||{})){
   const point=page.coordinates?.[0],story=page.extract?.trim()
   if(!point||!story||!(/building|museum|church|temple|synagogue|house|school|tower|historic|library|station|theat[er]|hotel|monument|memorial|landmark|fortress|battlefield|cemetery|archaeological|hall|castle|mosque|cathedral|stadium|factory|mall/i.test(story.slice(0,450))))continue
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

gps.onclick=()=>{
 if(watch!==null)return stopGPS()
 if(!navigator.geolocation||!isSecureContext)return stopGPS('Location unavailable. Open in a browser with location support over HTTPS or localhost.')
 const id=++session
 gps.textContent='Stop GPS'
 gps.setAttribute('aria-pressed','true')
 statusLine.textContent='Waiting for your location…'
 try{
  watch=navigator.geolocation.watchPosition(({coords})=>{
   if(id!==session)return
   if(coords.accuracy>500){statusLine.textContent='Waiting for a more accurate location…';return}
   const fix=L.latLng(coords.latitude,coords.longitude)
   if(pinned&&pinned.from.distanceTo(fix)>200)pinned=null
   position=fix
   if(!dot){
    accuracyRing=L.circle(position,{weight:1,interactive:false}).addTo(map)
    dot=L.circleMarker(position,{radius:9,weight:3,color:'white',fillColor:'#1267db',fillOpacity:1,interactive:false}).addTo(map)
   }
   dot.setLatLng(position)
   accuracyRing.setLatLng(position).setRadius(coords.accuracy)
   update()

   discover()
  },error=>{
   if(id!==session)return
   if(error.code===1){

    if(window.GuideVoice)return stopGPS('Allow precise location in Android Settings → Apps → Local Guide → Permissions → Location, then retry.')
    const policy=document.permissionsPolicy||document.featurePolicy
    const reason=policy?.allowsFeature('geolocation')===false?'This browser view blocks geolocation.': 'Location blocked. '+error.message
    stopGPS(reason+' Open http://127.0.0.1:8765/ in Chrome on this Mac. Allow Location for this site and Google Chrome in macOS Location Services, then retry.')
   }
   else statusLine.textContent='Location unavailable · Retrying…'
  },{enableHighAccuracy:true,maximumAge:5000,timeout:20000})
 }catch{stopGPS('Location unavailable in this browser.')}
}
dialog.onclose=()=>{if(position)update();else if(watch===null&&preview.querySelector('small').textContent.includes('Wikipedia'))select(0)}
map.on('resize',()=>position?centerGPS():fit())
window.addEventListener('pagehide',()=>{if(watch!==null)stopGPS()})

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
  const response=await fetch('https://overpass.kumi.systems/api/interpreter?'+new URLSearchParams({data:query}),{signal:controller.signal})
  const data=await response.json()
  if(search.controller!==controller)return
  if(!response.ok||data.remark)throw Error()
  const rows=data.elements.map(e=>{
   const pt=e.center||e,t=e.tags
   return [t.name,pt.lat,pt.lon,t.cuisine?.replaceAll('_',' '),[t['addr:housenumber'],t['addr:street'],t['addr:city']].filter(Boolean).join(' '),e.type+'/'+e.id]
  }).filter(r=>Number.isFinite(r[1])&&Number.isFinite(r[2]))
  renderRestaurants(rows,'OpenStreetMap')
 }catch{
  if(search.controller===controller)renderRestaurants(restaurants,'Live search unavailable · Saved Beachwood listings only')
 }finally{clearTimeout(timer)}
}
select(0)
navigator.permissions?.query({name:'geolocation'}).then(p=>{
 if(p.state==='granted'&&watch===null&&session===0)gps.click()
}).catch(()=>{})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&position)discover()})
setInterval(()=>{
 if(document.hidden||dialog.open)return
 if(position){lastSearch=null;discover()}
 if(search)showRestaurants(search.origin,search.name,true)
},300000)

window.guideStop=()=>{
 narration.stop()
 if(watch!==null)stopGPS()
}
