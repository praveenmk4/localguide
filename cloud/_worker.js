// Pages advanced mode. Only the APK and the sign-in UI are public.
const cookie='__Host-guide'
const flags='; Path=/; HttpOnly; Secure; SameSite=Lax'
const json=(body,status=200,token)=> {
 const headers={'Cache-Control':'no-store'}
 if(token!==undefined)headers['Set-Cookie']=cookie+'='+token+flags+'; Max-Age='+(token?3600:0)
 return Response.json(body,{status,headers})
}
async function route(request,env){
 const {origin,pathname}=new URL(request.url)
 const asset=async path=>{
  const r=await env.ASSETS.fetch(new Request(origin+path))
  const h=new Headers(r.headers)
  h.set('Cache-Control','private, no-store')
  h.set('X-Content-Type-Options','nosniff')
  h.set('X-Frame-Options','DENY')
  if(path==='/LocalGuide.apk'){
   h.set('Content-Type','application/vnd.android.package-archive')
   h.set('Content-Disposition','attachment; filename="LocalGuide.apk"')
  }
  return new Response(request.method==='HEAD'?null:r.body,{status:r.status,headers:h})
 }
 if(['/LocalGuide.apk','/login.js','/revision.txt'].includes(pathname))return asset(pathname)
 if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return new Response('Local Guide is awaiting sign-in configuration. Please check back soon.',{status:503,headers:{'Cache-Control':'no-store'}})
 const token=request.headers.get('Cookie')?.split(/; */).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1)
 async function auth(path,body,bearer){
  const headers={apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'}
  if(bearer)headers.Authorization='Bearer '+bearer
  const r=await fetch(env.SUPABASE_URL+'/auth/v1/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,redirect:'error'})
  return r.ok?r.json():null
 }
 const user=async t=>t&&await auth('user',null,t)
 // Check the exact token with Supabase before reading its signed assurance level.
 async function verified(t){
  if(!t||!await user(t))return false
  const part=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')
  return JSON.parse(atob(part)).aal==='aal2'
 }
 if(pathname.startsWith('/auth/')){
  if(request.method!=='POST'||request.headers.get('Origin')!==origin)return json({},403)
  if(pathname==='/auth/logout')return json({},200,'')
  if(request.headers.get('Content-Type')!=='application/json')return json({},400)
  const {account,password,code}=await request.json()
  if(pathname==='/auth/verify'){
   const profile=await user(token)
   const factor=profile?.factors?.find(f=>f.factor_type==='totp'&&f.status==='verified')||profile?.factors?.find(f=>f.factor_type==='totp')
   if(!factor||!/^\d{6}$/.test(code))return json({error:'Start over and enter a six-digit code.'},400)
   const base='factors/'+factor.id
   const challenge=await auth(base+'/challenge',{},token)
   const result=challenge&&await auth(base+'/verify',{challenge_id:challenge.id,code},token)
   if(!await verified(result?.access_token))return json({error:'Verification failed. Try a fresh code.'},401)
   return json({},200,result.access_token)
  }
  if(!['/auth/register','/auth/login'].includes(pathname)||typeof account!=='string'||typeof password!=='string')return json({},400)
  const register=pathname==='/auth/register'
  const session=await auth(register?'signup':'token?grant_type=password',{email:account,password})
  if(!session?.access_token)return json({error:register?'Check your email for confirmation, then sign in.':'Check your email and password.'},401)
  const access=session.access_token
  const profile=await user(access)
  if(!profile)return json({error:'Sign-in failed.'},401)
  if(profile.factors?.some(f=>f.factor_type==='totp'&&f.status==='verified'))return json({},200,access)
  const factor=await auth('factors',{factor_type:'totp',issuer:'Local Guide'},access)
  if(!factor?.totp?.secret)return json({error:'Could not start authenticator enrollment.'},400)
  return json({secret:factor.totp.secret},200,access)
 }
 if(!['GET','HEAD'].includes(request.method))return json({},405)
 if(!await verified(token))return pathname==='/'?asset('/login'):json({},401)
 return asset(pathname)
}
export default {async fetch(request,env){
 try{return await route(request,env)}catch{return json({error:'Sign-in service unavailable.'},503)}
}}
