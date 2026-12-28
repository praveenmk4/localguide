import {readFileSync,writeFileSync,copyFileSync,existsSync,mkdirSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const out='dist'
const sha=process.env.WORKERS_CI_COMMIT_SHA || process.env.CF_PAGES_COMMIT_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
if(!/^[a-f0-9]{40}$/.test(sha)) throw Error('Missing build revision')
if(existsSync(out)&&!existsSync(out+'/revision.txt'))throw Error('Refusing to overwrite an unknown dist folder')
rmSync(out,{recursive:true,force:true})
mkdirSync(out)
writeFileSync(out+'/revision.txt',sha+'\n')
for(const path of ['voice.js','restaurants.js','leaflet.css','leaflet.js','LICENSE-leaflet','index.html','gps.js','cloud/_headers']){
 copyFileSync(path,out+'/'+path.split('/').pop())
}
writeFileSync(out+'/404.html','Not found')
