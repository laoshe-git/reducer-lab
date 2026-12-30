// 03 防护罩和电机轴轴向净距。13 电机预览不依赖整机参考解。
import assert from 'node:assert/strict'
import Module from 'manifold-3d'
import * as One from './geo.js'
import * as Two from './geo2.js'
import * as K1 from './calc.js'
import * as K2 from './calc2.js'
import {groups,motors} from './data.js'

const w=await Module()
w.setup()
One.init(w)
One.setMesh(w.Mesh)
const volume=(a,b)=>{
 const hit=a.intersect(b)
 try{return hit.volume()}finally{hit.delete()}
}
const samePair=(hit,a,b)=>(hit.a===a&&hit.b===b)||(hit.a===b&&hit.b===a)

for(const [scheme,G,K] of [[1,One,K1],[2,Two,K2]]){
 for(const m of motors){
  const {g,parts}=G.motorPreview(m.id)
  try{
   assert.equal(g.mot.id,m.id)
   assert.deepEqual(G.spinAxis(g,'M'),[0,0])
   assert.equal(G.spinAngles(g,.4).M,.4)
   assert.equal(parts.length,3)
   assert(parts.every(p=>p.item==='motor'&&p.solid.status()==='NoError'&&p.solid.volume()>0))
   const shaft=parts.find(p=>p.spin==='M').solid.boundingBox()
   assert(Math.abs((scheme===1?-shaft.min[1]:shaft.max[1])-m.E)<1e-5)
  }finally{G.free(parts)}
 }
 console.log('方案',scheme,'独立预览全部',motors.length,'种电动机通过')
 for(const [i,[F,v,D]] of groups.entries()){
  const t={F,v,D},g=G.layout(t,K.reference(t)),parts=G.build(g)
  try{
   const guards=parts.filter(p=>p.item==='guard'),shaft=parts.find(p=>p.item==='motor'&&p.spin==='M')
   assert.equal(guards.length,2)
   assert(guards.every(p=>!p.soft&&p.solid.status()==='NoError'&&p.solid.volume()>0))
   assert.equal(G.clashCount(parts),new Set(parts.map(p=>p.item).filter(id=>!['belt','cbelt','oil'].includes(id))).size)
   const collisions=G.clash(parts)
   assert.deepEqual(collisions,[],JSON.stringify({scheme,group:i+1,collisions}))
   for(const p of guards)assert(Math.abs(volume(p.solid,shaft.solid))<1e-6)
   if(scheme===1&&i===7){
    const base=parts.find(p=>p.item==='base'),cover=parts.find(p=>p.item==='cover')
    const low={...cover,solid:cover.solid.translate([0,0,-.01])}
    try{
     const expected=volume(base.solid,low.solid),hit=G.clash([base,low]).find(h=>samePair(h,'base','cover'))
     assert(Math.abs(expected-364.674)<.001&&hit&&Math.abs(hit.v-expected)<1e-6)
     assert.deepEqual(G.clash([base,low],365),[])
     console.log('第 8 组，箱盖下移 0.01 mm，检出相交',hit.v.toFixed(3),'mm³')
    }finally{low.solid.delete()}
   }
   if(scheme===1&&i>=6&&i<=8){
    // 故意将刚性罩板向 +y 推回旧位置，验证相交对照。移动量由实体边界独立计算。
    const guard=guards[0],outer=guard.solid.boundingBox().min[1],end=shaft.solid.boundingBox().min[1]
    const gap=end-outer-3
    assert(gap>=10-1e-6)
    const bad={...guard,solid:guard.solid.translate([0,gap+10,0])}
    try{
     const expected=volume(bad.solid,shaft.solid)
     const hit=G.clash([bad,shaft]).find(h=>samePair(h,'guard','motor'))
     assert(expected>3300&&hit&&Math.abs(hit.v-expected)<1e-6)
     console.log('第',i+1,'组，罩板净距',gap.toFixed(2),'mm，人工相交反例检出',hit.v.toFixed(3),'mm³')
    }finally{bad.solid.delete()}
   }
  }finally{G.free(parts)}
 }
 console.log('方案',scheme,groups.length,'组全部刚性组件无干涉，防护罩与电机轴实体交集为零')
}
