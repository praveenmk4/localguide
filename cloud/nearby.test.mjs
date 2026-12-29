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
