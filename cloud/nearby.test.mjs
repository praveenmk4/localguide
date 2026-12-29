const realNow=Date.now; Date.now=()=>Date.UTC(2030,0,1)
import assert from 'node:assert/strict'
import worker from './nearby.mjs'
let calls=0,code=200
const db=new Map()
globalThis.caches={default:{match:async key=>db.get(key.url)?.clone(),put:async (key,r)=>db.set(key.url,r)}}
globalThis.fetch=async (url,opts)=>{
 calls++
 assert(!opts.headers.Cookie)
 return Response.json(url.includes('wikipedia')?{query:{}}:{elements:[]},{status:code})
}
const get=path=>worker.fetch(new Request('https://test.invalid/api/nearby/'+path,{headers:{Cookie:'test='+calls}}))
for(const kind of ['wiki','food','places']){
 const path=kind+'/10370/-20375'
 assert.equal((await get(path)).headers.get('X-Guide-Cache'),'MISS')
 assert.equal((await get(path)).headers.get('X-Guide-Cache'),'HIT')
}
assert.equal(calls,3)
assert.equal((await get('food/99999/1')).status,400)
code=429
assert.equal((await get('food/2/1')).status,429)
code=200
assert.equal((await get('food/2/1')).headers.get('X-Guide-Cache'),'MISS')
assert.equal(db.size,4)
let primary=0,backup=0
globalThis.fetch=async url=>{
 if(!url.includes('wikipedia')){
  primary++
  return new Response(null,{status:429,headers:{'Retry-After':'900'}})
 }
 backup++
 assert.equal(new URL(url).searchParams.get("colimit"),"50")
 return Response.json({query:{pages:{1:{pageid:1,title:'Art Museum',coordinates:[{lat:40,lon:-82}]},2:{pageid:2,title:'Park High School',coordinates:[{lat:40,lon:-82}]}}}})
}
const first=await get('places/10000/-20500')
assert.equal(first.headers.get('X-Guide-Source'),'wikipedia-fallback')
assert.equal((await first.json()).landmarks.length,1)
assert.equal((await get('places/10000/-20500')).headers.get('X-Guide-Cache'),'HIT')
await get('places/10001/-20500')
assert.equal(primary,1)
assert.equal(backup,2)
Date.now=realNow
