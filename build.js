import {build} from 'esbuild'
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
await mkdir('dist',{recursive:true})
await build({entryPoints:['src/app.js'],bundle:true,outfile:'dist/app.js',minify:true,legalComments:'eof',target:['safari16','chrome110'],define:{'process.env.NODE_ENV':'"production"'}})
for(const file of ['index.html','style.css','island.svg'])await copyFile('src/'+file,'dist/'+file)
const packages=JSON.parse(await readFile('package-lock.json','utf8')).packages
let licenses=''
for (const [dir,pkg] of Object.entries(packages)){
  if (!dir||pkg.dev)continue
  for(const name of ['LICENSE','LICENSE.md','LICENSE.txt','license','License.txt']){
    try{licenses+=dir+' '+pkg.version+'\n'+await readFile(dir+'/'+name,'utf8')+'\n';break}
    catch(e){if(e.code!=='ENOENT')throw e}
  }
}
await writeFile('dist/licenses.txt',licenses)
