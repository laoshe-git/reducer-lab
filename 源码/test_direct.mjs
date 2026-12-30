import Module from 'manifold-3d'
import * as K from './direct.js'
import {groups} from './data.js'
import assert from 'node:assert/strict'
const G=K.geometry,w=await Module();w.setup();G.init(w);G.setMesh(w.Mesh)
for(let [F,v,D] of groups){
 const t={F,v,D},c=K.reference(t),g=G.layout(t,c),ps=G.build(g),cl=G.clash(ps)
 console.log(F,D,cl.map(x=>[x.a,x.b,Math.round(x.v)]),ps.filter(p=>p.solid.isEmpty()).map(p=>p.item))
 assert(K.steps.every(s=>K.stepState(s.n,t,c).done))
 assert(!K.checks(g.r).some(x=>x.bad&&x.lv!=='tip'))
 for(let i=1;i<=6;i++)assert(K.stepState(i,t,c).done)
 assert(!K.checks(g.r).some(x=>x.lv==='warn'&&x.bad))
 assert.equal(g.r.n1,g.mot.n);assert.equal(g.r.RH,g.r.Fn/2)
 assert(ps.some(p=>p.item==='couplingH')&&!ps.some(p=>['pulley1','pulley2','belt'].includes(p.item)))
 assert.equal(cl.length,0);assert(ps.every(p=>!p.solid.isEmpty()&&p.solid.status()==="NoError"))
 G.free(ps)
}
