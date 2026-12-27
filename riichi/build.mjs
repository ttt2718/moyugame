import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync,cpSync,readdirSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
rmSync('dist',{recursive:true,force:true})
mkdirSync('dist')
for(const file of ['assets','manifest.webmanifest','index.html','LICENSE-majiang.txt'])cpSync(file,'dist/'+file,{recursive:true})
await build({entryPoints:['src/app.js','src/worker.js','src/style.css'],outdir:'dist',bundle:true,external:['./assets/*'],target:'safari15.4',format:'iife',minify:true,charset:'utf8',legalComments:'inline'})
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>f.parentPath.slice(4).replaceAll('\\','/').slice(1)+(f.parentPath==='dist'?'':'/')+f.name).sort()
const hash=createHash('sha256')
const src=readFileSync('src/sw.js','utf8')
hash.update(src)
for (const name of files) hash.update(name).update(readFileSync('dist/'+name))
const version=hash.digest('hex').slice(0,12)
writeFileSync('dist/sw.js',src.replace('__VERSION__',JSON.stringify(version)).replace('__FILES__',JSON.stringify(files)))
console.log('Release',version,files)
