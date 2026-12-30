// 随机改动设计，确认：没有“装不起来”提示的设计都能生成实体，统计干涉。分片运行：node test_fuzz.mjs 片号 次数 [方案 1|2]
import Module from 'manifold-3d'
import {groups} from './data.js'
const two=process.argv[4]==='2',G=await import(two?'./geo2.js':'./geo.js'),{reference,derive,checks,fields}=await import(two?'./calc2.js':'./calc.js')
const w=await Module();w.setup();G.init(w);G.setMesh(w.Mesh)
let seed=+(process.argv[2]||1)*7919,n=+(process.argv[3]||60);const rnd=()=>(seed=seed*16807%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)]
const num={b1:[30,110],b2:[25,100],z1:[17,34],z2:[60,140],D1:[4,25],D2:[4,20],D3:[3,14],Db:[25,60],oil:[8,20],a0:[380,700],z3:[18,38],z4:[50,110],b3:[40,110],b4:[35,100],D4:[2,24]}
let built=0,hard=0,crash=0,hit={},stat=0
for(let i=0;i<n;i++){let [F,v,D]=pick(groups),t={F,v,D},c=reference(t)
 for(let k=0;k<1+Math.floor(rnd()*5);k++){let x=pick(fields.filter(x=>x.kind!=='calc'&&!['K','phid','ib','K2','phid2','i1'].includes(x.id)));c[x.id]=String(x.kind==='pick'?pick(x.opt).v:Math.round(num[x.id][0]+rnd()*(num[x.id][1]-num[x.id][0])))}
 let ck=checks(derive(t,c));if(ck.some(x=>x.lv==='hard'&&x.bad)){hard++;continue}
 try{let g=G.layout(t,c),p=G.build(g);if(p.some(q=>q.solid.status()!=='NoError'||q.solid.isEmpty()))stat++;built++
  for(let x of G.clash(p)){let k=x.a+'/'+x.b;(hit[k]??=[]).push([+x.v.toFixed(0),i])}G.free(p)}catch(e){crash++;console.log('崩溃',String(e.message||e).slice(0,160),JSON.stringify(c).slice(0,900))}}
console.log(`方案${two?2:1} 片 ${process.argv[2]}：可装 ${built}，拦下 ${hard}，崩溃 ${crash}，坏实体 ${stat}`);for(let [k,l] of Object.entries(hit))console.log('  ',k,l.length+' 次','最大',Math.max(...l.map(x=>x[0])),'例',l[0][1])
process.exit(crash||stat?1:0)
