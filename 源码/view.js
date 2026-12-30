import {planMotion,stagedOffsets,explodeMotion} from './motion.js'
import * as THREE from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {loop,spinAxis,spinAngles} from './geo.js'
const V=(...a)=>new THREE.Vector3(...a)
const finish={cast:[0x0c5f5c,.42,.22],cap:[0x12706b,.42,.25],deep:[0x17393b,.42,.3],gear1:[0xd9a24c,.3,.85],gear2:[0xb9c3c6,.34,.88],shaft:[0xd3dbdd,.25,.92],sleeve:[0xa98d62,.4,.8],race:[0xe6ecee,.16,.95],ball:[0xffffff,.08,1],cage:[0xc08a3e,.4,.85],key:[0xe08a2c,.4,.55],shiny:[0xeef3f4,.18,.95],zinc:[0x9aa3a6,.42,.85],felt:[0x5a4632,.95,0],gasket:[0xc8452c,.8,0],gold:[0xd7a64f,.3,.88],glass:[0xf2c14e,.1,0,.75],oil:[0xd99a1c,.12,0,.5],frame:[0x2b3a3d,.55,.35],motor:[0x2f6f8f,.45,.3],pulley:[0x4a5357,.45,.7],rubber:[0x1b1d1d,.85,0],guard:[0xf0a11c,.4,.1,.3],coupling:[0x8d979b,.35,.85],nylon:[0xf3ead2,.6,0],drum:[0xb4bcbe,.4,.75],steel:[0xaab3b6,.4,.8],cbelt:[0x2a2c2c,.9,0]}
// 按夹角分组求法线，权重取顶角，避免布尔运算产生的细长三角形在平面上留下条纹
function creased(m,deg){let P=m.vertProperties,k=m.numProp,I=m.triVerts,n=I.length/3,nv=P.length/k,F=new Float32Array(n*3),W=new Float32Array(n*3),cs=Math.cos(deg*Math.PI/180)
 let rep=new Uint32Array(nv);for(let i=0;i<nv;i++)rep[i]=i;if(m.mergeFromVert)for(let i=0;i<m.mergeFromVert.length;i++)rep[m.mergeFromVert[i]]=m.mergeToVert[i]
 let head=new Uint32Array(nv+1);for(let i=0;i<I.length;i++)head[rep[I[i]]+1]++;for(let i=0;i<nv;i++)head[i+1]+=head[i];let at=head.slice(),adj=new Uint32Array(I.length)
 for(let t=0;t<n;t++){let q=[0,1,2].map(j=>I[t*3+j]*k),x=q.map(o=>[P[o],P[o+1],P[o+2]]),e=(a,b)=>[x[b][0]-x[a][0],x[b][1]-x[a][1],x[b][2]-x[a][2]],u=e(0,1),w=e(0,2),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...c)
  if(l>1e-7)F.set([c[0]/l,c[1]/l,c[2]/l],t*3);for(let j=0;j<3;j++){let a=e(j,(j+1)%3),b=e(j,(j+2)%3),d=Math.hypot(...a)*Math.hypot(...b);W[t*3+j]=l>1e-7&&d?Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/d))):0;adj[at[rep[I[t*3+j]]]++]=t*3+j}}
 let pos=new Float32Array(n*9),nor=new Float32Array(n*9);for(let c=0;c<n*3;c++){let t=(c/3|0)*3,o=I[c]*k,r=rep[I[c]],fx=F[t],fy=F[t+1],fz=F[t+2],X=0,Y=0,Z=0;for(let i=head[r];i<head[r+1];i++){let d=adj[i],s=(d/3|0)*3;if(F[s]*fx+F[s+1]*fy+F[s+2]*fz>=cs){X+=F[s]*W[d];Y+=F[s+1]*W[d];Z+=F[s+2]*W[d]}}let l=Math.hypot(X,Y,Z);if(l<1e-6){X=fx;Y=fy;Z=fz;l=1}pos.set([P[o],P[o+1],P[o+2]],c*3);nor.set([X/l,Y/l,Z/l],c*3)}
 let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));return g}
export function create(host){
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;host.appendChild(renderer.domElement)
 const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.03).texture;scene.environmentIntensity=.75
 const cam=new THREE.PerspectiveCamera(30,1,5,30000);cam.up.set(0,0,1)
 const ctl=new OrbitControls(cam,renderer.domElement);ctl.enableDamping=true;ctl.dampingFactor=.12;ctl.maxPolarAngle=Math.PI*.94
 const sun=new THREE.DirectionalLight(0xfff4e2,2.1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.8;scene.add(sun,sun.target)
 const fill=new THREE.DirectionalLight(0xd6ecff,.55);scene.add(fill)
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShadowMaterial({opacity:.2}));floor.receiveShadow=true;scene.add(floor)
 const mats={};for(let [k,[c,r,m,o]] of Object.entries(finish)){mats[k]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,transparent:!!o,opacity:o||1,depthWrite:!o,side:o?THREE.DoubleSide:THREE.FrontSide});mats[k].name=k}
 const root=new THREE.Group(),extra=new THREE.Group();scene.add(root,extra)
 const parts=[]
 const A={renderer,scene,cam,ctl,root,items:{},g:null,spinTh:0,flying:[],explode:0,onframe:null,mats}
 let camAnim=null,stopRender=false
 A.load=(g,sourceParts)=>{ // parts: build() 的输出
  A.clear();A.g=g
  for(let p of sourceParts){let it=A.items[p.item];if(!it){it=A.items[p.item]={group:new THREE.Group(),meshes:[],spins:[],box:new THREE.Box3()};it.group.name=p.item;root.add(it.group)}
   let m=p.solid.getMesh(),ge=creased(m,p.mat==='ball'||p.mat==='rubber'?70:33);ge.computeBoundingBox();it.box.union(ge.boundingBox)
   let me=new THREE.Mesh(ge,mats[p.mat]);let tr=mats[p.mat].transparent;me.castShadow=!tr;me.receiveShadow=!tr;me.userData={item:p.item,mat:p.mat,cover:p.cover};if(tr)me.renderOrder=p.mat==='guard'?6:3
   if(p.spin){let [x,z]=spinAxis(g,p.spin),pv=new THREE.Group();pv.position.set(x,0,z);me.position.set(-x,0,-z);pv.add(me);it.group.add(pv);it.spins.push([pv,p.spin])}else it.group.add(me)
   const box=ge.boundingBox
   parts.push({item:p.item,mat:p.mat,spin:p.spin,role:p.role||'',min:box.min.toArray(),max:box.max.toArray(),me,home:me.position.clone()})
   it.meshes.push(me)}
  for(let it of Object.values(A.items))it.group.visible=false}
 A.clear=()=>{A.stopMotion();parts.length=0;for(let it of Object.values(A.items)){root.remove(it.group);it.meshes.forEach(m=>m.geometry.dispose())}A.items={};A.flying=[];extra.clear();A.run=null;A.explode=0}
 A.show=ids=>{A.stopMotion();let s=new Set(ids);for(let [k,it] of Object.entries(A.items)){it.group.visible=s.has(k)}A.place()}
 A.offsets={}
 A.place=()=>{
  for(const [k,it] of Object.entries(A.items))it.group.position.set(...(A.offsets[k]||[0,0,0]))
 }
 // 分解后的外包范围按各网格单独计算，避免两侧端盖、升起的箱盖和上方螺钉被裁掉。
 const moved=new Map()
 const itemBox=k=>{
  const it=A.items[k],b=A.explode&&moved.has(k)?moved.get(k):it.box
  return b.clone().translate(it.group.position)
 }
 A.box=ids=>{let b=new THREE.Box3();for(let k of ids)if(A.items[k])b.union(itemBox(k));return b}
 const corners=ids=>ids.flatMap(k=>{if(!A.items[k])return [];let b=itemBox(k);return Array.from({length:8},(_,i)=>V(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z))})
 // 当前可见零件在画面上的左右边界
 A.extent=()=>{let x=corners(Object.keys(A.items).filter(k=>A.items[k].group.visible)).map(p=>A.project([p.x,p.y,p.z])[0]);return [Math.min(...x),Math.max(...x)]}
 A.view=(ids,dir=[-.75,-1.15,.72],o={})=>{let b=o.box||A.box(ids);if(b.isEmpty())return;if(o.headroom)b.max.z+=o.headroom;let c=b.getCenter(V()),d=V(...dir).normalize(),r=0,s=cam.aspect,t=Math.tan(cam.fov*Math.PI/360)
  let right=V().crossVectors(d,V(0,0,1)).normalize().negate(),up=V().crossVectors(d,right).normalize(),L=0;if(up.z<0)up.negate()
  for(let i=0;i<8;i++){let p=V(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).sub(c),dep=p.dot(d);L=Math.max(L,Math.abs(p.dot(right))/(t*s)+dep,Math.abs(p.dot(up))/t+dep)}
  if(o.mx!==undefined){let P=corners(ids),w=renderer.domElement.clientWidth||1,h=renderer.domElement.clientHeight||1,sx=t*s*Math.max(.35,1-2*o.mx/w),sy=t*Math.max(.5,1-2*(o.my||0)/h);
   if(o.headroom)P.push(...P.map(p=>V(p.x,p.y,b.max.z)))
   for(let k=0;k<6;k++){L=0;for(let p of P){let q=p.clone().sub(c),e=q.dot(d);L=Math.max(L,Math.abs(q.dot(right))/sx+e,Math.abs(q.dot(up))/sy+e)}
    let m=[1e9,-1e9,1e9,-1e9];for(let p of P){let q=p.clone().sub(c),z=L-q.dot(d),x=q.dot(right)/z,y=q.dot(up)/z;m=[Math.min(m[0],x),Math.max(m[1],x),Math.min(m[2],y),Math.max(m[3],y)]}c.addScaledVector(right,(m[0]+m[1])/2*L).addScaledVector(up,(m[2]+m[3])/2*L)}}
  let to=c.clone().addScaledVector(d,L*(o.pad||1.12)),sz=b.getSize(V()).length()
  let fz=o.floor??b.min.z;floor.position.set(c.x,c.y,fz-.5);floor.scale.setScalar(sz*8);A.floorZ=fz
  sun.target.position.copy(c);sun.position.copy(c).add(V(-.45,-.75,1.25).multiplyScalar(sz*1.2));let q=sun.shadow.camera;q.left=q.bottom=-sz*.75;q.right=q.top=sz*.75;q.near=1;q.far=sz*4;q.updateProjectionMatrix();fill.position.copy(c).add(V(1,.6,.5).multiplyScalar(sz))
  cam.near=Math.max(2,L/60);cam.far=L*30;cam.updateProjectionMatrix()
  if(o.now){cam.position.copy(to);ctl.target.copy(c);ctl.update();camAnim=null}else camAnim={p0:cam.position.clone(),t0:ctl.target.clone(),p1:to,t1:c,s:performance.now(),d:650}}
 // 使用独立的部件轨迹，网格只加平移，不破坏内圈和轴的局部旋转中心。
 let playing=null
 const changed=new Set(),clips=new Map()
 function pose(i,delta){
  const p=parts[i],m=p.me
  changed.add(i);m.visible=!!delta
  if(!delta)return
  const offset=A.offsets[p.item]||[0,0,0]
  const rest=!playing||playing.stage===1?[0,0,0]:offset
  m.position.set(p.home.x+delta[0]-rest[0],p.home.y+delta[1]-rest[1],p.home.z+delta[2]-rest[2])
 }
 // 按带路逐段显示，润滑油从油池底部上升。裁剪仅限演示材质，试车时恢复。
 function reveal(i,u){
  const p=parts[i],m=p.me,oil=p.item==='oil'
  if(!clips.has(i)){
   const orig=m.material,plane=new THREE.Plane(oil?V(0,0,-1):V(-1,0,0),0)
   m.material=orig.clone();m.material.clippingPlanes=[plane];m.material.clipShadows=true
   clips.set(i,{orig,plane});renderer.localClippingEnabled=true
  }
  const axis=oil?2:0
  clips.get(i).plane.constant=p.min[axis]-.1+u*(.2+p.max[axis]-p.min[axis])
 }
 A.stopMotion=()=>{
  for(const i of changed){const p=parts[i];p.me.visible=true;p.me.position.copy(p.home)}
  changed.clear();moved.clear()
  for(const [i,q]of clips){const me=parts[i].me;me.material.dispose();me.material=q.orig}
  if(clips.size){clips.clear();renderer.localClippingEnabled=false}
  playing=null;A.flying.length=0
 }
 A.station=(st,done)=>{
  if(st>=2)A.offsets=stagedOffsets(A.g,parts,st,done)
  A.place()
 }
 let beforeSplit=null
 A.separate=(stage,done,t)=>{
  if(t&&!A.explode)beforeSplit={pos:cam.position.clone(),target:ctl.target.clone()}
  const restore=!t&&A.explode&&beforeSplit
  A.stopMotion();A.explode=t;A.place()
  if(!t){
   if(restore){cam.position.copy(restore.pos);ctl.target.copy(restore.target);ctl.update();camAnim=null}
   beforeSplit=null;return
  }
  const tracks=explodeMotion(A.g,stage,parts,done,t)
  for(const [i,delta]of tracks)pose(i,delta)
  parts.forEach((p,i)=>{
   const name=p.item
   if(!A.items[name].group.visible)return
   if((stage===3&&name==='oil')||(stage===4&&name==='belt')||(stage===5&&name==='cbelt'))reveal(i,Math.max(0,1-t*3))
   if(!moved.has(name))moved.set(name,new THREE.Box3())
   const d=V(...(tracks.get(i)||[0,0,0]))
   moved.get(name).union(p.me.geometry.boundingBox.clone().translate(d))
  })
  // 沿当前观察方向拉远，将整个分解范围留在画面内。归零时回到操作前的机位。
  const dir=cam.position.clone().sub(ctl.target).normalize().toArray()
  A.view([...moved.keys()],dir,{now:true,pad:1.04,mx:32,my:65})
  if(beforeSplit&&t<.18){
   const u=t/.18,f=1-u*u*(3-2*u)
   cam.position.lerp(beforeSplit.pos,f);ctl.target.lerp(beforeSplit.target,f);ctl.update()
  }
 }
 A.fly=(step,done)=>{
  A.stopMotion();A.explode=0;A.station(step.st,done)
  const plan=planMotion(A.g,step,parts,done.slice(0,-1)),s=performance.now()
  for(const k of step.geo)if(A.items[k])A.items[k].group.visible=true
  playing={stage:step.st,plan,id:step.id,s,d:plan.duration,ids:step.geo}
  A.flying.push(playing);tick(s)
 }
 const hot=new Map()
 A.tint=(map={})=>{for(let [me,m] of hot){me.material=m}hot.clear();for(let [k,col] of Object.entries(map)){let it=A.items[k];if(!it)continue;for(let me of it.meshes){let o=me.material,m=o.clone();m.emissive=new THREE.Color(col);m.emissiveIntensity=.55;hot.set(me,o);me.material=m}}}
 A.ghostCover=on=>{for(let k of ['cover','peep','jack'])for(let me of A.items[k]?.meshes||[]){let m=hot.get(me)||me.material;if(on){if(!me.userData.solid){me.userData.solid=me.material;let q=me.material.clone();q.transparent=true;q.opacity=.16;q.depthWrite=false;q.side=THREE.DoubleSide;me.material=q;me.castShadow=false;me.renderOrder=4}}else if(me.userData.solid){me.material=me.userData.solid;delete me.userData.solid;me.castShadow=true;me.renderOrder=0}}}
 A.spin=th=>{A.spinTh=th;if(!A.g)return;let s=spinAngles(A.g,th);for(let it of Object.values(A.items))for(let [pv,k] of it.spins)pv.rotation.y=s[k]}
 // 运行时的附加物：V 带标记、输送带接缝、托辊、货箱
 A.runway=()=>{extra.clear();let g=A.g,v=g.vloop,c=g.cloop,o={vm:[],cm:[],bx:[]};let wm=new THREE.MeshStandardMaterial({color:0xf5efdc,roughness:.8})
  for(let i=0;i<(v?g.c.zb:0);i++){let m=new THREE.Mesh(new THREE.BoxGeometry(26,12,.8),wm);m.position.y=g.yp+(i-(g.c.zb-1)/2)*15;extra.add(m);o.vm.push(m)}
  for(let i=0;i<6;i++){let m=new THREE.Mesh(new THREE.BoxGeometry(14,g.bw*.98,.8),wm);m.position.y=g.ydm;extra.add(m);o.cm.push(m)}
  let kraft=[0xc9965a,0xb9824a,0xd2a368].map(x=>new THREE.MeshStandardMaterial({color:x,roughness:.85}));for(let i=0;i<4;i++){let s=[190-i%2*40,g.bw*.5,120+i%3*25],m=new THREE.Mesh(new THREE.BoxGeometry(...s),kraft[i%3]);m.castShadow=true;m.receiveShadow=true;m.userData.h=s[2];extra.add(m);o.bx.push(m);let tape=new THREE.Mesh(new THREE.BoxGeometry(s[0]+.6,34,s[2]+.6),wm);tape.material=kraft[2];m.add(tape)}
  o.rollMat=null;A.run=o;A.travel(0,0)}
 A.travel=(sv,sc,load=1)=>{let o=A.run,g=A.g;if(!o)return;let put=(m,l,s,off)=>{let q=l.at(s);m.position.x=q.p[0]+q.n[0]*off;m.position.z=q.p[1]+q.n[1]*off;m.rotation.y=Math.atan2(q.n[0],q.n[1])}
  o.vm.forEach((m,i)=>put(m,g.vloop,sv+i*30,3));o.cm.forEach((m,i)=>put(m,g.cloop,-sc+i*g.cloop.len/6,4.3))
  let top=g.R+8.2,run=g.Lcv-10,drop=460,cyc=run+drop;o.bx.forEach((m,i)=>{m.visible=load>0;let s=((sc+i*cyc/4)%cyc+cyc)%cyc,h=m.userData.h/2
   if(s<=run){m.position.set(g.xt-s,g.ydm,top+h);m.rotation.set(0,0,0)}else{let u=(s-run)/drop,zb=g.zf+12+h,z0=top+h;m.position.set(g.a+10-(g.R+215)*Math.min(1,u*1.25),g.ydm,Math.max(zb,z0-(z0-zb)*Math.max(0,u*1.15-.12)**2*1.05));m.rotation.set(0,-Math.min(1,u*2)*.5*(u<.8?1:Math.max(0,(1-u)*5)),0)}})}
 A.hideRun=()=>{extra.clear();A.run=null}
 A.project=p=>{let v=V(...p).project(cam),r=renderer.domElement;return [(v.x+1)/2*r.clientWidth,(1-v.y)/2*r.clientHeight,v.z]}
 const ray=new THREE.Raycaster();A.pick=(x,y)=>{let r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),cam);let vis=[];for(let it of Object.values(A.items))if(it.group.visible)vis.push(...it.meshes.filter(m=>m.visible&&!m.material.transparent));return ray.intersectObjects(vis,false)[0]?.object.userData.item}
 // 某点是露在外面（on）、被零件挡住（hid），还是悬空（air）
 A.seen=p=>{let q=V(...p),d=q.clone().sub(cam.position),l=d.length();ray.set(cam.position,d.normalize());let vis=[];for(let it of Object.values(A.items))if(it.group.visible)vis.push(...it.meshes.filter(m=>m.visible&&!m.material.transparent));let h=ray.intersectObjects(vis,false)[0]?.distance;return h===undefined||h>l+14?'air':h<l-14?'hid':'on'}
 A.thumb=(ids,w=220,h=150)=>{let one=ids.length===1&&{dowel:[A.g.pins[0],9],sideBolts:[[A.g.bx[0],-A.g.by],22],edgeBolts:[A.g.eb[0],17]}[ids[0]],bx;if(one){bx=A.items[ids[0]].box.clone();bx.min.x=one[0][0]-one[1];bx.max.x=one[0][0]+one[1];bx.min.y=one[0][1]-one[1];bx.max.y=one[0][1]+one[1]}let vis={};for(let [k,it] of Object.entries(A.items)){vis[k]=it.group.visible;it.group.visible=ids.includes(k)}extra.visible=false;floor.visible=false
  let p=cam.position.clone(),t=ctl.target.clone(),as=cam.aspect,ex=A.explode,ofs=A.offsets,ca=camAnim;A.explode=0;A.offsets={};A.place();cam.aspect=w/h;let sz=new THREE.Vector2();renderer.getSize(sz);let pr=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(w*2,h*2,false);A.view(ids,[-.8,-1.05,.65],{now:1,pad:1.08,box:bx});renderer.render(scene,cam);let u=document.createElement('canvas');u.width=w*2;u.height=h*2;u.getContext('2d').drawImage(renderer.domElement,0,0);let d=u.toDataURL('image/webp',.82)
  renderer.setPixelRatio(pr);renderer.setSize(sz.x,sz.y,false);A.explode=ex;A.offsets=ofs;cam.aspect=as;cam.position.copy(p);ctl.target.copy(t);cam.updateProjectionMatrix();ctl.update();camAnim=ca;extra.visible=true;floor.visible=true;for(let k in vis)A.items[k].group.visible=vis[k];A.place();return d}
 A.shot=(w=1500,h=900,ids,dir)=>{let p=cam.position.clone(),t=ctl.target.clone(),as=cam.aspect,sz=new THREE.Vector2();renderer.getSize(sz);let pr=renderer.getPixelRatio(),ca=camAnim;renderer.setPixelRatio(1);renderer.setSize(w,h,false);cam.aspect=w/h;A.view(ids,dir,{now:1,pad:1.05});renderer.render(scene,cam);let u=document.createElement('canvas');u.width=w;u.height=h;let q=u.getContext('2d');q.fillStyle='#f3f4f0';q.fillRect(0,0,w,h);q.drawImage(renderer.domElement,0,0);let d=u.toDataURL('image/jpeg',.88);renderer.setPixelRatio(pr);renderer.setSize(sz.x,sz.y,false);cam.aspect=as;cam.position.copy(p);ctl.target.copy(t);cam.updateProjectionMatrix();ctl.update();camAnim=ca;return d}
 const ease=t=>1-(1-t)**3
 function tick(now){
  if(!playing)return
  const {plan,id,s,d}=playing,t=Math.max(0,Math.min(1,(now-s)/d))
  if(t>=1){A.stopMotion();return}
  for(const [i,delta]of plan.at(t)){
   pose(i,delta)
   if(id==='oil'||id==='cbelt'||id==='belt')reveal(i,t)
  }
 }
 A.size=()=>{let w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
 new ResizeObserver(()=>A.size()).observe(host);A.size()
 let last=performance.now()
 const frame=now=>{requestAnimationFrame(frame);if(stopRender||!host.clientWidth)return;let dt=Math.min(.1,(now-last)/1000);last=now
  if(camAnim){let t=Math.min(1,(now-camAnim.s)/camAnim.d),k=ease(t);cam.position.lerpVectors(camAnim.p0,camAnim.p1,k);ctl.target.lerpVectors(camAnim.t0,camAnim.t1,k);if(t>=1)camAnim=null}
  tick(now);ctl.update();A.onframe?.(dt,now);renderer.render(scene,cam)}
 ctl.addEventListener('start',()=>camAnim=null);requestAnimationFrame(frame)
 return A}
