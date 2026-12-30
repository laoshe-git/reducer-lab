import Module from 'manifold-3d'
import * as G from './geo.js'
import {reference} from './calc.js'
import {groups} from './data.js'
process.on('uncaughtException',e=>{console.log('错误',e.name,String(e.message).slice(0,300));console.log(String(e.stack).split('\n').filter(l=>l.includes('/geo.js')||l.includes('test_geo')).map(l=>l.slice(-60)).join('\n'));process.exit(2)})
const w=await Module();w.setup();G.init(w);G.setMesh(w.Mesh)
let bad=0,only=process.argv[2]
for(let [i,[F,v,D]] of groups.entries()){if(only&&i+1!=only)continue
 let t={F,v,D},c=reference(t),t0=Date.now(),g=G.layout(t,c),ps=G.build(g),t1=Date.now(),cl=G.clash(ps)
 let st=ps.filter(p=>p.solid.isEmpty()||p.solid.status()!=='NoError'||!(p.solid.volume()>0)).map(p=>p.item)
 let tri=ps.reduce((s,p)=>s+p.solid.numTri(),0)
 // 一个齿距内抽 6 个相位查齿面干涉
 let pi=ps.find(p=>p.item==='pinion').solid,ge=ps.find(p=>p.item==='gear').solid.translate([-g.a,0,0]),mv=0;for(let k=0;k<6;k++){let th=360/c.z1*k/6;mv=Math.max(mv,pi.rotate([0,th,0]).intersect(ge.rotate([0,-th*c.z1/c.z2,0]).translate([g.a,0,0])).volume())}
 if(cl.length||st.length||mv>8)bad++
 console.log(i+1,'件',ps.length,'三角形',tri,'生成',t1-t0,'ms 查干涉',Date.now()-t1,'ms','啮合重叠',mv.toFixed(2),'坏实体',st.join()||'无')
 for(let x of cl)console.log('   干涉',x.a,x.b,x.v.toFixed(0),'mm³ 于',x.at.map(q=>q.toFixed(0)).join())
}
process.exit(bad?1:0)
