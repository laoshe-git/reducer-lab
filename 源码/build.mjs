import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const r=await build({entryPoints:['app.js'],bundle:true,minify:true,format:'iife',write:false,loader:{'.wasm':'binary'},external:['module'],define:{'import.meta.url':'"file:///"'},target:'chrome110',legalComments:'none',charset:'utf8',logLevel:'error'})
const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script')
const base=readFileSync('style.css','utf8'), template=readFileSync('index.tpl.html','utf8')
const html=template.replace('/*CSS*/',()=>base).replace('/*JS*/',()=>js)
writeFileSync('../机械设计基础课程设计实训平台.html',html)
writeFileSync('../docs/index.html',html)
