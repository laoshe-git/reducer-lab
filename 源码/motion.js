// 单位 mm。原点是最终设计位置，+Y 朝输出端。所有时间参数均为相对进度。
// 这里不依赖 Three.js，实机播放与离线实体相交检测使用同一条轨迹。
const origin=[0,0,0],axis={H:'pinion',M:'shaftM',L:'shaftL'}
const clamp=t=>Math.min(1,Math.max(0,t))
const ease=t=>t*t*t*(10+t*(6*t-15))
const remaining=(t,a=0,b=1)=>ease(clamp((b-t)/(b-a)))
const names={pinion:'H',shaftM:'M',shaftL:'L',gear:'L',gearKey:'L',key2:'M',key4:'L',gear2:'M',gear4:'L'}
const family=s=>names[s]||(/^(sling|bearing)[HML]$/.test(s)?s.at(-1):null)
const seats=g=>g.sh.length===3?['H','M','L']:['H','L']
const preHeight=(g,input)=>Math.max(155,(input?g.r.cpH:g.r.cp).D+40)
const spread=k=>k==='H'?-36:k==='L'?36:0
const sideOf=p=>p.min[1]+p.max[1]<0?-1:1
const endTravel=(p,shaft,sign)=>sign>0?shaft.max[1]+27-p.min[1]:shaft.min[1]-27-p.max[1]
const liftOf=(g,parts)=>Math.max(...parts.filter(p=>family(p.item)).map(p=>-p.min[2]))+g.hb+24
// 分阶段预排，未选完的组件停在剖分面上方。刷新、撤销和重新进入时保持相同工位。
export function stagedOffsets(g,parts,stage,done){
 const ans={}
 if(stage===2 && !seats(g).every(k=>done.includes('set'+k))){
  const z=liftOf(g,parts)
  for(const {item} of parts){const k=family(item);if(k&&done.includes('set'+k))ans[item]=[spread(k),0,z]}
 }
 if(stage===4 && g.sh.length===3 && done.includes('motor')&&!done.includes('couplingH'))ans.motor=[0,0,preHeight(g,true)]
 if(stage===5 && done.includes('drum')&&!done.includes('coupling'))ans.drum=[0,0,preHeight(g,false)]
 return ans
}
export function planMotion(g,step,parts,done=[]){
 const {id,dir,geo}=step,tracks=new Map()
 const all=fn=>parts.forEach((p,i)=>{if(geo.includes(p.item))fn(p,i)})
 const one=item=>parts.find(p=>p.item===item)
 let duration=850
 // 延迟段在开始前不显示，以免尚未轮到的紧固件悬在工作区。
 const slide=(i,delta,a=0,b=1)=>tracks.set(i,t=>t<a?null:delta.map(x=>x*remaining(t,a,b)))
 if(/^sling|^bearing/.test(id)){
  const shaft=one(axis[id.at(-1)]),bearing=id.startsWith('bearing')
  duration=bearing?1350:1060
  all((p,i)=>{
   const s=sideOf(p)
   const delta=bearing?(s<0?shaft.min[1]-27+g.yb:shaft.max[1]+27-g.yb):endTravel(p,shaft,s)
   slide(i,[0,delta,0])
  })
 }else if(['gear','gear2','gear4'].includes(id)){
  const shaft=one(id==='gear2'?'shaftM':'shaftL')
  all((p,i)=>slide(i,[0,endTravel(p,shaft,dir[1]),0]));duration=1150
 }else if(/^set[HML]$/.test(id)){
  const selected=seats(g).filter(k=>done.includes('set'+k)||'set'+k===id)
  const last=selected.length===g.sh.length,z=liftOf(g,parts)
  duration=last?1840:800
  parts.forEach((p,i)=>{
   const k=family(p.item)
   if(!selected.includes(k))return
   tracks.set(i,t=>{
    const drop='set'+k===id?86*remaining(t,0,last?.26:1):0
    return [spread(k)*(last?remaining(t,.26,.55):1),0,z*(last?remaining(t,.55,1):1)+drop]
   })
  })
 }else if(id==='sideBolts'||id==='edgeBolts'||id==='box'){
  const box=id==='box',h=box?g.ft+12+g.shim:id==='sideBolts'?2*g.hb:2*g.bfl
  duration=box?1700:1190
  all((p,i)=>{
   if(p.role==='nut'&&p.item===id || p.role==='nut'&&box&&p.item==='foot'){
    slide(i,[0,0,-(box?g.c.bf*1.4+7:id==='sideBolts'?g.c.bs*1.5+8:g.c.be*1.5+8)],box?.79:.56,1)
   }else if(!box)slide(i,[0,0,h+52],0,.56)
   else slide(i,[0,0,Math.max(310,g.H*1.7)],0,.76)
  })
 }else if(id.startsWith('cap')){
  duration=1220
  all((p,i)=>{
   const s=sideOf(p),sc=p.mat==='zinc',gas=p.mat==='gasket'
   const tip=id==='capHo'?-one('pinion').min[1]:id==='capLo'?one('shaftL').max[1]:g.ys
   const length=Math.max(52,tip-g.yb+26)
   slide(i,[0,s*(sc?50:length),0],sc?.68:gas?0:.34,sc?1:gas?.34:.68)
  })
 }else if(id==='peep'){
  const [x,r]=g.arcs[g.top[0]],[xx,rr]=g.arcs[g.top[1]],u=(rr-r)/(xx-x)
  duration=1150
  all((p,i)=>{
   let [a,b,d]=p.mat==='gasket'?[0,.30,49]:p.mat==='zinc'?[.68,1,27]:[.3,.68,95]
   slide(i,[-u*d,0,Math.sqrt(1-u*u)*d],a,b)
  })
 }else if(id==='drum'||(id==='motor'&&g.sh.length===3)){
  const z=preHeight(g,id==='motor')
  all((p,i)=>tracks.set(i,t=>[0,0,z+110*remaining(t)]))
 }else if(id==='coupling'||id==='couplingH'){
  // 远侧轴和轴上的键已在预装位。两半轮毂沿各自轴线推入，不在两根已靠拢的轴之间硬塞。
  const input=id==='couplingH',peer=input?'motor':'drum',sign=input?-1:1
  const z=preHeight(g,input),cp=input?g.r.cpH:g.r.cp
  duration=input?2980:2350
  // 输入侧没有整根柱销的操作空间。先在近端预插，电机后退让开销头，再落座并轴向合拢。
  const motorAt=t=>[0,-(cp.b+7)*(1-remaining(t,.37,.58))*remaining(t,.74,.91),z*remaining(t,.54,.74)]
  parts.forEach((p,i)=>{
   if(p.item===peer){
    if(!input)tracks.set(i,t=>[0,0,z*remaining(t,.47,.81)])
    else tracks.set(i,t=>{
     const v=motorAt(t)
     if(p.mat==='zinc')v[2]+=29*(1-remaining(t,.37,.54))*remaining(t,.91,1)
     return v
    })
   }
   if(p.item!==id)return
   if(p.mat==='key')slide(i,[0,0,57],0,.15)
   else if(p.mat==='nylon'){
    if(input)slide(i,[0,-(cp.b+6),0],.37,.54)
    else slide(i,[0,2*cp.b+cp.S+2,0],.81,1)
   }else{
    const far=p.role==='far',len=p.max[1]-p.min[1]
    tracks.set(i,t=>{
     if(t<.15)return null
     const v=far?(input?motorAt(t):[0,0,z*remaining(t,.47,.81)]):[0,0,0]
     v[1]+=sign*(far?-1:1)*(len+21)*remaining(t,.15,input?.37:.47)
     return v
    })
   }
  })
 }else if(id==='pulley2'){
  duration=1460
  all((p,i)=>{
   if(p.mat==='key')slide(i,[0,0,62],0,.22)
   else if(p.mat==='zinc')slide(i,[0,-45,0],.74,1)
   else slide(i,[0,-g.r.Bp-42,0],.22,.74)
  })
 }else if(id==='guard'){
  all((p,i)=>slide(i,p.role==='arch'?[0,0,Math.max(175,p.max[2]*2)]:[0,-205,0]))
 }else if(['belt','cbelt','oil'].includes(id)){
  // 柔性带按最终带路逐段显示，油液从油池底部升起，不将整块闭环或油池当作刚体平移。
  duration=id==='cbelt'?1570:1240
  all((p,i)=>slide(i,origin))
 }else{
  all((p,i)=>slide(i,dir.map(d=>d*(step.st>=4?270:id==='cover'?Math.max(205,g.H+50):id==='dowel'?83:105))))
 }
 return {duration,at(t){const state=new Map();for(const [i,sample]of tracks)state.set(i,sample(t));return state}}
}

// 分解只移动已装零件。每个阶段按相反的工艺方向退开，油和带单独显示。
export function explodeMotion(g,stage,parts,done,t){
 const map=new Map(),r=(a,b)=>1-remaining(t,a,b)
 const caps=r(0,.35),lid=r(.22,.75),up=r(.52,1)
 const baseZ=liftOf(g,parts)
 const high=Math.max(285,baseZ*1.76)
 const parked=!seats(g).every(k=>done.includes('set'+k))
 const [x,r0]=g.arcs[g.top[0]],[y,r1]=g.arcs[g.top[1]],s=(r1-r0)/(y-x)
 parts.forEach((p,i)=>{
  const name=p.item,side=sideOf(p)
  if(stage===2||stage===3||stage===6){
   if(name==='cover'||name==='jack')map.set(i,[0,0,high*lid+(name==='jack'?45*caps:0)])
   if(name==='peep')map.set(i,[-55*s*caps,0,high*lid+Math.sqrt(1-s*s)*55*caps])
   if(name==='gauge'||name==='drain')map.set(i,[95*caps,0,0])
   if(name==='dowel'||name.endsWith('Bolts')){
    if(p.role==='nut')map.set(i,[0,0,-18*r(0,.13)])
    else map.set(i,[0,0,high*lid+(name==='dowel'?65:99)*r(.1,.35)])
   }
   if(name.startsWith('cap')){
    const d=Math.max(125,oneEnd(g,name)+24)
    map.set(i,[0,side*(d*r(.08,.35)+(p.mat==='zinc'?46*r(0,.09):0)),0])
   }
   if(family(name)&&!parked){
    // 独立爆炸图先整体抬起轴系，再拉开中心距，轴承和挡油环沿各自轴端展开。
    const k=family(name),unpack=stage===6?r(.78,1):0
    let dy=0
    if(unpack&&/^(bearing|sling)/.test(name)){
     const shaft=parts.find(q=>q.item===axis[k])
     const end=side>0?shaft.max[1]:shaft.min[1]
     dy=(end+side*(name.startsWith('bearing')?78:25)-side*g.yb)*unpack
    }
    map.set(i,[spread(k)*1.65*unpack,dy,baseZ*.76*up])
   }
  }else if(stage===4||stage===5){
   if(name==='guard')map.set(i,p.role==='arch'?[0,0,225*r(0,.36)]:[0,-205*r(0,.36),0])
   if(stage===5&&name==='coupling'&&p.mat==='nylon'){
    const cp=g.r.cp
    map.set(i,[0,(2*cp.b+cp.S+2)*r(.37,1),0])
   }
   if(stage===4&&g.r.cpH&&done.includes('couplingH')){
    const cp=g.r.cpH
    if(name==='motor'||(name==='couplingH'&&p.role==='far'))map.set(i,[0,-(2*cp.b+cp.S+12)*r(.22,.58),name==='motor'&&p.mat==='zinc'?29*r(0,.21):0])
    if(name==='couplingH'&&p.mat==='nylon')map.set(i,[0,-(cp.b+6)*r(.59,1),0])
   }
   if(stage===4&&!g.r.cpH){
    if(name==='pulley1')map.set(i,[0,-164*r(.38,1),0])
    if(name==='pulley2'&&p.mat!=='key')map.set(i,[0,-(164*r(.38,1)+(p.mat==='zinc'?46*r(0,.32):0)),0])
   }
   if(stage===5&&['rollers','tail'].includes(name))map.set(i,[0,0,(name==='tail'?220:120)*r(.45,1)])
  }
 })
 return map
}
function oneEnd(g,id){return id==='capLo'?g.r.Lc+40:id==='capHo'?(g.r.LcH||g.r.Bp)+40:0}
