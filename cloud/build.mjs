import {readFileSync,writeFileSync,copyFileSync,existsSync,mkdirSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const out='dist'
const sha=process.env.CF_PAGES_COMMIT_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
if(!/^[a-f0-9]{40}$/.test(sha)) throw Error('Missing build revision')
if(existsSync(out)&&!existsSync(out+'/revision.txt'))throw Error('Refusing to overwrite an unknown dist folder')
rmSync(out,{recursive:true,force:true})
mkdirSync(out)
writeFileSync(out+'/revision.txt',sha+'\n')
for(const path of ['voice.js','restaurants.js','leaflet.css','leaflet.js','LICENSE-leaflet','cloud/login.js','cloud/_worker.js','cloud/_headers']){
 copyFileSync(path,out+'/'+path.split('/').pop())
}
const page=readFileSync('index.html','utf8')
if(!page.includes('<nav></nav>'))throw Error('Missing navigation')
writeFileSync(out+'/index.html',page.replace('<nav></nav>','<button id="logout">Sign out</button><nav></nav>'))
writeFileSync(out+'/gps.js',readFileSync('gps.js','utf8')+`
document.getElementById('logout').onclick=async()=>{
 window.guideStop()
 const response=await fetch('/auth/logout',{method:'POST'})
 if(response.ok)location.replace('/')
}
`)
let login=readFileSync('cloud/login.html','utf8')
if(existsSync('cloud/LocalGuide.apk'))copyFileSync('cloud/LocalGuide.apk',out+'/LocalGuide.apk')
else login=login.replace(/<a href="\/LocalGuide.apk".*?<\/a>/,'')
writeFileSync(out+'/login.html',login)
writeFileSync(out+'/404.html','Not found')
