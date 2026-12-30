import {sections,moments} from './moments.js'
import {groups,eligible,assist} from './study.js'
import {guide} from './guide.js'
import {groups as tasks} from './data.js'
import assert from 'node:assert/strict'
for(let s of [1,2]){
 const K=await import(s===1?'./calc.js':'./calc2.js')
 const ids=K.fields.filter(eligible).map(x=>x.id)
 for(const [F,v,D] of tasks){
 const task={F,v,D,years:6,hours:2400},raw=K.reference(task),S={raw,task,seen:{}}
 for(let id of ids)delete raw[id]
 for(let n=1;n<=6;n++){
 let g=groups(s,n,guide)
 if(g)assert.deepEqual(g.flatMap(x=>x[1]),K.stepFields(n).map(x=>x.id))
 assist(K,S,n)
 assert(K.stepState(n,task,raw).done)
 }
 assert.equal(Object.keys(S.assisted).length,ids.length)
 let r=K.derive(task,raw)
 for(const x of sections(r,s===2)){
 assert(Math.abs(x.M-x.F*x.l/1000)<1e-7)
 assert(Math.abs(x.se-x.Me*1000/(0.1*x.d**3))<1e-7)
 }
 assert(!/NaN|undefined|Infinity|补全/.test(moments(r,s===2)))
 }
 console.log(s,tasks.length,'组通过',ids.length,ids)
}
import {shaftData,shaftPlots,bend} from './shaftPlots.js'
for(let s of [1,2]){
 const K=await import(s===1?'./calc.js':'./calc2.js')
 for(const [F,v,D] of tasks){
 const task={F,v,D,years:6,hours:2400},r=K.derive(task,K.reference(task)),two=s===2
 const a=shaftData(r,two),rows=sections(r,two),svg=shaftPlots(r,two)
 assert(!/NaN|Infinity|undefined/.test(svg))
 assert.equal(svg.match(/<svg/g).length,s+1)
 for(const d of a){
 assert(d.x.every((v,i)=>!i||v>d.x[i-1]))
 assert.equal(d.m[0],0);assert.equal(d.m[3],0)
 for(let j=0;j<3;j++)for(let u of [0,1])assert(Math.abs(bend(d,j,u)-d.m[j+u])<1e-8)
 }
 for(let row of rows)assert(a.some(d=>d.T===row.T&&d.m.some(m=>Math.abs(Math.abs(m)-row.M)<1e-8)))
 if(two){
 const mid=a[1]
 for(let j=0;j<3;j++)for(let u of [.1,.5,.9]){
 const x=mid.x[j]+u*(mid.x[j+1]-mid.x[j]),p=Math.max(0,x-r.xB),q=Math.max(0,x-r.LM+r.xA)
 const mt=r.RBt*x-r.Ft3*p-r.Ft1*q,mr=(r.Fr3*(r.LM-r.xB)-r.Fr1*r.xA)/r.LM*x-r.Fr3*p+r.Fr1*q
 assert(Math.abs(bend(mid,j,u)-Math.hypot(mt,mr)/1000)<1e-8)
 }
 }else assert(Math.abs((r.RH*r.LH/2-r.FQ*(r.lq+r.LH/2))/1000-a[0].m[2])<1e-8)
 }
 console.log('方案',s,'全部 10 组内力图与截面校核通过')
}
