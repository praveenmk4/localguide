// Only fixed queries for a rounded area are accepted. Never forward client headers.
export function provider(kind,lat,lon){
 if(kind==='wiki'){
  const params=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'geosearch',ggscoord:lat+'|'+lon,ggsradius:3800,ggslimit:15,prop:'coordinates|extracts',exintro:1,explaintext:1,exlimit:15})
  return 'https://en.wikipedia.org/w/api.php?'+params
 }
 const around='(around:3800,'+lat+','+lon+')'
 // Indexed bounding boxes avoid multiple expensive radius scans.
 const dx=Math.min(180,0.035/Math.max(0.0001,Math.cos(lat*Math.PI/180)))
 const box=Math.abs(lat)>85||Math.abs(lon)+dx>180?around:
  '('+[lat-0.035,lon-dx,lat+0.035,lon+dx].map(n=>n.toFixed(5)).join(',')+')'
 const groups={
  tourism:'attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park',
  leisure:'park|garden|nature_reserve|bowling_alley|water_park|amusement_arcade',
  amenity:'cinema|theatre|arts_centre|cafe|ice_cream|marketplace|music_venue',
  shop:'mall',historic:'castle|monument|memorial|ruins|archaeological_site'
 }
 const query=kind==='food'?'[out:json][timeout:25];nwr["amenity"="restaurant"]["name"]'+around+';out center;':'[out:json][timeout:20];('+Object.entries(groups).map(([key,values])=>
  'nwr["name"]["'+key+'"~"^('+values+')$"]'+box+';').join('')+');out center;'

 return 'https://overpass.kumi.systems/api/interpreter?'+new URLSearchParams({data:query})
}
const error=(status,retry)=>new Response(null,{status,headers:{'Cache-Control':'no-store',...(retry?{'Retry-After':retry}:{})}})
export default {
 async fetch(request){
  const url=new URL(request.url)
  const match=/^\/api\/nearby\/(food|places|wiki)\/(-?\d{1,5})\/(-?\d{1,5})$/.exec(url.pathname)
  if(request.method!=='GET'||!match||url.search)return error(400)
  const [,kind,x,y]=match
  if(Math.abs(x)>22500||Math.abs(y)>45000)return error(400)
  const key=new Request(url.origin+'/area-v3/'+kind+'/'+Number(x)+'/'+Number(y))
  const cache=caches.default
  const hit=await cache.match(key).catch(()=>null)
  let response=hit
  let status=hit?'HIT':'MISS'
  if(!hit){
   const headers={'User-Agent':'LocalGuide/1.3 (https://github.com/praveenmk4/localguide)','Accept':'application/json'}
   const places=kind==='places'
   const backoff=new Request(url.origin+'/overpass-places-cooldown')
   const blocked=places&&(Date.now()<Date.parse('2026-12-29T09:00:00Z')||await cache.match(backoff).catch(()=>null))
   let source=kind==='wiki'?'wikipedia':'overpass'
   let raw
   try{
    if(blocked)throw Error('Provider cooldown')
    const endpoint=new URL(provider(kind,x/250,y/250))
    const upstream=await fetch(places?'https://overpass.private.coffee/api/interpreter':endpoint.href,{
     ...(places?{method:'POST',body:endpoint.searchParams}:{}),headers,
     signal:AbortSignal.timeout(places?12000:18000)
    })
    if([429,503].includes(upstream.status)){
     const retry=upstream.headers.get('Retry-After')||'60'
     if(!places)return error(upstream.status,retry)
     const seconds=Math.max(1,Math.ceil(Number(retry)||(Date.parse(retry)-Date.now())/1000||60))
     await cache.put(backoff,new Response('wait',{headers:{'Cache-Control':'public, max-age='+seconds}})).catch(()=>{})
    }
    if(!upstream.ok)throw Error('Upstream unavailable')
    raw=await upstream.text()
    const data=JSON.parse(raw)
    if(data.error||data.remark||(kind==='wiki'?!data.query&&!('batchcomplete' in data):!Array.isArray(data.elements)))throw Error('Invalid dataset')
   }catch{
    if(!places)return error(502)
    try{
     const params=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'geosearch',ggscoord:x/250+'|'+y/250,ggsradius:3800,ggslimit:50,colimit:50,prop:'coordinates|description'})
     const alt=await fetch('https://en.wikipedia.org/w/api.php?'+params,{headers,signal:AbortSignal.timeout(8000)})
     if(!alt.ok)return error(503,alt.headers.get('Retry-After')||'60')
     const data=await alt.json()
     if(data.error||(!data.query?.pages&&!('batchcomplete' in data)))return error(503,'60')
     const landmarks=[]
     for(const page of Object.values(data.query?.pages||{})){
      const pt=page.coordinates?.[0], text=page.title+' '+(page.description||'')
      if(!Number.isFinite(pt?.lat)||!Number.isFinite(pt.lon)||!Number.isInteger(page.pageid)||!page.title)continue
      if(/\b(schools?|academy|college|university|station|district|suburb|municipality)\b/i.test(text))continue
      if(!/\b(museum|park|gallery|garden|temple|memorial|landmark|monument|arena|stadium|theater|theatre|zoo|aquarium|mall|lifestyle center|shopping|historic|castle|cathedral|synagogue|waterfall|trail|beach|attraction)\b/i.test(text))continue
      landmarks.push({name:page.title,lat:pt.lat,lon:pt.lon,id:page.pageid,description:page.description})
     }
     raw=JSON.stringify({elements:[],landmarks})
     source='wikipedia-fallback'
    }catch{return error(503,'60')}
   }
   response=new Response(raw,{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=900','X-Guide-Source':source}})
   try{await cache.put(key,response.clone())}catch{status='BYPASS'}
  }
  return new Response(response.body,{headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Guide-Cache':status,'X-Guide-Source':response.headers.get('X-Guide-Source')}})
 }
}
