// 二级方案：10 组参考设计逐组生成，查干涉、坏实体和两对齿轮的啮合。node test_geo2.mjs [组号]
import Module from 'manifold-3d'
import * as G from './geo2.js'
import {reference} from './calc2.js'
import {groups} from './data.js'
const w=await Module();w.setup();G.init(w);G.setMesh(w.Mesh)
let bad=0,only=process.argv[2]
for(let [i,[F,v,D]] of groups.entries()){if(only&&i+1!=only)continue
 let t={F,v,D},c=reference(t),t0=Date.now(),g=G.layout(t,c),ps=G.build(g),t1=Date.now(),cl=G.clash(ps),st=ps.filter(p=>p.solid.isEmpty()||p.solid.status()!=='NoError'||!(p.solid.volume()>0)).map(p=>p.item)
 let mv=G.meshes(g).map(([p,q,x,a,z1,z2])=>{let P=ps.find(k=>k.item===p).solid.translate([-x,0,0]),Q=ps.find(k=>k.item===q).solid.translate([-x-a,0,0]),m=0;for(let k=0;k<6;k++){let th=360/z1*k/6;m=Math.max(m,P.rotate([0,th,0]).intersect(Q.rotate([0,-th*z1/z2,0]).translate([a,0,0])).volume())}return m})
 // 真正啮合：把大轮转半个齿距应当严重重叠
 let [p,q,x,a,z1,z2]=G.meshes(g)[1],P=ps.find(k=>k.item===p).solid.translate([-x,0,0]),Q=ps.find(k=>k.item===q).solid.translate([-x-a,0,0]),off=P.intersect(Q.rotate([0,180/z2,0]).translate([a,0,0])).volume()
 if(cl.length||st.length||Math.max(...mv)>8||off<50)bad++
 console.log(i+1,'件',ps.length,'三角形',ps.reduce((s,p)=>s+p.solid.numTri(),0),'生成',t1-t0,'ms 查干涉',Date.now()-t1,'ms 啮合重叠',mv.map(x=>x.toFixed(2)).join('/'),'错齿对照',off.toFixed(0),'坏实体',st.join()||'无','中心高',g.H,'垫高',g.shim)
 for(let x of cl)console.log('   干涉',x.a,x.b,x.v.toFixed(0),'mm³ 于',x.at.map(q=>q.toFixed(0)).join())}
process.exit(bad?1:0)
