// 参数化零件。坐标：mm，x 由小齿轮指向大齿轮，y 沿轴线（带轮在 −y，输送机在 +y），z 向上，剖分面 z=0。
import * as T from './data.js'
import {derive,capD} from './calc.js'
const {PI,sin,cos,tan,acos,atan2,sqrt,hypot,max,min,ceil,round,asin,abs}=Math
let M,X
let arena=null
// 记录建模过程中的中间实体，建完即释放，避免反复改设计时 wasm 内存增长
export function init(w){M=w.Manifold;X=w.CrossSection;if(M.__tracked)return;M.__tracked=1
 const wrap=(o,ks)=>{for(let k of ks){let fn=o[k];if(typeof fn!=='function')continue;o[k]=function(...a){let r=fn.apply(this,a);if(arena&&r&&typeof r.delete==='function')arena.add(r);return r}}}
 wrap(M,['cube','cylinder','sphere','extrude','revolve','union','ofMesh','hull']);wrap(X,['hull','ofPolygons']);wrap(M.prototype,['add','subtract','intersect','translate','rotate','mirror','trimByPlane','scale'])}
export const free=parts=>parts?.forEach(p=>{if(p.solid&&!p.solid.isDeleted())p.solid.delete()})
const U=(...a)=>M.union(a.flat(Infinity).filter(Boolean))
const box=(x0,x1,y0,y1,z0,z1)=>M.cube([x1-x0,y1-y0,z1-z0]).translate([x0,y0,z0])
const N=96
// 沿 y 的圆柱
const cy=(r,y0,y1,x=0,z=0,n=N)=>M.cylinder(y1-y0,r,r,n).rotate([-90,0,0]).translate([x,y0,z])
const cz=(r,z0,z1,x=0,y=0,n=32)=>M.cylinder(z1-z0,r,r,n).translate([x,y,z0])
const cx=(r,x0,x1,y=0,z=0,n=32)=>M.cylinder(x1-x0,r,r,n).rotate([0,90,0]).translate([x0,y,z])
// 回转体。pts 为 [y,r] 折线（外轮廓），绕 y 轴
const rev=(pts,n=N)=>M.revolve([pts.map(([y,r])=>[r,y])],n).rotate([-90,0,0])
const ccw=p=>{let s=0;for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s>0?p:[...p].reverse()}
const ring=(pts,n=N)=>M.revolve([ccw(pts.map(([y,r])=>[r,y]))],n).rotate([-90,0,0])
const tube=(ro,ri,y0,y1,x=0,z=0,n=N)=>ring([[y0,ri],[y1,ri],[y1,ro],[y0,ro]],n).translate([x,0,z])
// 阶梯轴，segs=[[y0,y1,r]…]，两端倒角
function shaft(segs,ch=1.6){
 let p=[[segs[0][0],0]];segs.forEach(([a,b,r],i)=>{if(i===0)p.push([a,r-ch],[a+ch,r]);else p.push([a,r]);if(i===segs.length-1)p.push([b-ch,r],[b,r-ch]);else p.push([b,r])})
 p.push([segs.at(-1)[1],0]);return ring(p,96)}
// xz 平面多边形沿 y 拉伸
const ey=(poly,y0,y1)=>M.extrude([ccw(poly.map(([x,z])=>[x,-z]))],y1-y0).rotate([-90,0,0]).translate([0,y0,0])
const circ=(x,z,r,n=96)=>Array.from({length:n},(_,i)=>[x+r*cos(2*PI*i/n),z+r*sin(2*PI*i/n)])
// 多个圆的公共外包络，沿 y 拉伸。arcs=[[x,r]…]
const hullN=(arcs,y0,y1)=>M.extrude(X.hull(arcs.map(([x,r],i)=>X.ofPolygons([ccw(circ(x,0,r,i?160:128))]))),y1-y0).rotate([-90,0,0]).translate([0,y0,0])
const hull2=(x1,z1,r1,x2,z2,r2,y0,y1)=>{let h=X.hull([X.ofPolygons([ccw(circ(x1,-z1,r1,128))]),X.ofPolygons([ccw(circ(x2,-z2,r2,160))])]);let m=M.extrude(h,y1-y0).rotate([-90,0,0]).translate([0,y0,0]);return m}
export function gearPoly(z,m,phase=0,thin=.06){
 const r=m*z/2,al=PI/9,rb=r*cos(al),ra=r+m,rf=r-1.25*m,inv=a=>tan(a)-a,psi=PI/2/z-thin/(2*r),o=[],r0=max(rf+.12*m,rb)
 const half=q=>psi+inv(al)-inv(acos(min(1,rb/q))),K=6
 for(let i=0;i<z;i++){let c=phase+2*PI*i/z,L=[];for(let k=0;k<=K;k++){let q=r0+(ra-r0)*k/K;L.push([q,half(q)])}
  let hb=min(half(r0)+.08*m/r0,PI/z*.96);let pts=[[rf,-hb],...L.map(([q,h])=>[q,-h]),...[...L].reverse(),[rf,hb]];for(let [q,h] of pts)o.push([q*cos(c+h),q*sin(c+h)])}
 return o}
function gearBody(z,m,y0,y1,phase){return M.extrude([gearPoly(z,m,phase)],y1-y0).rotate([-90,0,0]).translate([0,y0,0])}
const stad=(L,b,n=12)=>{let p=[],h=(L-b)/2;for(let i=0;i<=n;i++){let a=-PI/2+PI*i/n;p.push([h+b/2*cos(a),b/2*sin(a)])}for(let i=0;i<=n;i++){let a=PI/2+PI*i/n;p.push([-h+b/2*cos(a),b/2*sin(a)])}return p}
// 平键：长度沿 y，底面在 z0
const keyBody=(L,b,h,yc,z0,x=0)=>M.extrude([stad(L,b)],h).rotate([0,0,90]).translate([x,yc,z0])
const hex=(s,h)=>M.cylinder(h,s/sqrt(3),s/sqrt(3),6)
// 螺栓：头底面在 z=0，向下伸长 L
function bolt(d,L){let [s,k]=T.hexS[d],w=d*.16;return U(hex(s,k).translate([0,0,w]),cz(d/2,-L,w+.01,0,0,20),cz(s*.62,0,w+.01))}
// 安装时螺栓从上穿孔，螺母与下垫圈从下方沿螺杆旋入。孔径按简化光杆留隙。
function nutSet(d){const [s,k]=T.hexS[d],w=d*.16
 return U(hex(s,k*1.25).translate([0,0,-k*1.25-w]),cz(s*.62,-w,0)).subtract(cz(d/2+.12,-k*1.25-w-1,1,0,0,48))}
const sweepClosed=(sec,pts,nor)=>{ // sec: [[outward,y]…]；pts/nor 在 xz 平面
 const n=pts.length,k=sec.length,v=new Float32Array(n*k*3),t=[]
 for(let i=0;i<n;i++)for(let j=0;j<k;j++){let [o,y]=sec[j];v.set([pts[i][0]+nor[i][0]*o,y,pts[i][1]+nor[i][1]*o],(i*k+j)*3)}
 for(let i=0;i<n;i++)for(let j=0;j<k;j++){let a=i*k+j,b=i*k+(j+1)%k,c=((i+1)%n)*k+j,d=((i+1)%n)*k+(j+1)%k;t.push(a,b,c,b,d,c)}
 return [v,t]}
let MeshC
export function setMesh(C){MeshC=C}
const ofSweep=(sec,l)=>{let mk=s=>{let [v,t]=sweepClosed(s,l.pts,l.nor);return M.ofMesh(new MeshC({numProp:3,vertProperties:v,triVerts:new Uint32Array(t)}))};let m=mk(sec);if(m.volume()<0)m=mk([...sec].reverse());return m}
// 两圆外公切线闭合环，从 c1 上方出发，沿上边走向 c2
export function loop(x1,z1,r1,x2,z2,r2,step=8){
 let dx=x2-x1,dz=z2-z1,L=hypot(dx,dz),th=atan2(dz,dx),g=asin((r1-r2)/L)
 let up=th+PI/2-g,dn=th-PI/2+g,tl=sqrt(L*L-(r1-r2)**2)
 let w2=PI-2*g,w1=PI+2*g,len=[tl,r2*w2,tl,r1*w1],tot=len.reduce((a,b)=>a+b)
 const at=s=>{s=((s%tot)+tot)%tot
  if(s<len[0]){let k=s/tl,n=[cos(up),sin(up)];return {p:[x1+r1*n[0]+(dx+(r2-r1)*n[0])*k,z1+r1*n[1]+(dz+(r2-r1)*n[1])*k],n}}s-=len[0]
  if(s<len[1]){let a=up-s/r2;return {p:[x2+r2*cos(a),z2+r2*sin(a)],n:[cos(a),sin(a)]}}s-=len[1]
  if(s<len[2]){let k=s/tl,n=[cos(dn),sin(dn)];return {p:[x2+r2*n[0]-(dx+(r2-r1)*n[0])*k,z2+r2*n[1]-(dz+(r2-r1)*n[1])*k],n}}s-=len[2]
  let a=dn-s/r1;return {p:[x1+r1*cos(a),z1+r1*sin(a)],n:[cos(a),sin(a)]}}
 let pts=[],nor=[],n1=max(16,ceil(len[1]/step)),n3=max(16,ceil(len[3]/step)),S=[];for(let i=0;i<4;i++)S.push(len[0]*i/4)
 for(let i=0;i<n1;i++)S.push(len[0]+len[1]*i/n1);for(let i=0;i<4;i++)S.push(len[0]+len[1]+len[2]*i/4);for(let i=0;i<n3;i++)S.push(len[0]+len[1]+len[2]+len[3]*i/n3)
 for(let s of S){let q=at(s);pts.push(q.p);nor.push(q.n)}
 return {at,len:tot,pts,nor}}

export function layout(task,raw,r=derive(task,raw)){
 const c=r.c,g={r,c,a:r.a}
 const {bH,bL,cp}=r;g.e=10;g.shim=0
 g.Wi=c.b1/2+c.D2;g.Wo=g.Wi+c.delta;g.ys=g.Wi+r.Ls;g.yb=g.Wi+c.D3
 g.scrH=bH.D>=70?8:6;g.scrL=bL.D>=70?8:6;g.cH=capD(bH.D);g.cL=capD(bL.D);g.RbH=g.cH/2+2;g.RbL=g.cL/2+2
 // 轴承旁凸台高度：先保证两端盖之间放得下螺栓头，再取整
 let [hs]=T.hexS[c.bs],need=hs/sqrt(3)*2+6,hb=30,half=(R,h)=>sqrt(max(0,R*R-h*h))
 while(hb<.92*min(g.RbH,g.RbL)&&r.a-half(g.RbH,hb)-half(g.RbL,hb)<need)hb+=2
 g.hb=hb;let sH=half(g.RbH,hb),sL=half(g.RbL,hb),wr=hs*.62+3
 g.bx=[-max(sH+wr,bH.D/2+c.bs/2+8),(sH+r.a-sL)/2,r.a+max(sL+wr,bL.D/2+c.bs/2+8)]
 if(r.a-bL.D/2-bH.D/2>0)g.bx[1]=(bH.D/2+r.a-bL.D/2)/2*.5+g.bx[1]*.5
 g.by=g.Wo+r.C1;g.lug0=g.bx[0]-r.C2;g.lug1=g.bx[2]+r.C2
 let [k1,k2]=T.boltC[c.be];g.K=k1+k2;g.bfl=round(1.5*c.delta)
 g.r1=max(r.da1/2+c.D1,g.cH/2-c.delta);g.r2=r.da2/2+c.D1;g.xl=-g.r1;g.xr=r.a+g.r2
 g.fx0=min(g.xl-c.delta-g.K,g.lug0-24);g.fx1=max(g.xr+c.delta+g.K,g.lug1+24);g.fy=g.Wo+g.K
 g.floor=14;g.H=ceil((r.da2/2+c.Db+g.floor)/5)*5
 let [f1,f2]=T.boltC[c.bf];g.ft=round(2.5*c.delta);g.foy=g.Wo+f1+f2;g.fby=g.Wo+f1;let fw=T.hexS[c.bf][0]*.62+c.delta*.45+3;g.fbx=[min(g.xl-c.delta+30,-fw),max(g.xr+c.delta-30,r.a+fw)]
 let ye=max(g.Wi*.55,c.delta+T.hexS[c.be][0]*.62+3);g.eb=[];for(let y of [-1,1]){g.eb.push([g.xl-c.delta-k1,y*ye],[g.xr+c.delta+k1,y*ye]);let q=g.xr+c.delta-g.lug1;if(q>46)g.eb.push([g.lug1+q/2,y*(g.Wo+k1)])}
 g.pins=[[g.fx0+11,-(g.fy-12)],[g.fx1-11,g.fy-12]]
 g.jack=[g.fx1-13,-(g.fy-13)]
 g.y0=g.ys+27   // 轴伸台阶
 g.ang=(c.z2%2?0:PI/c.z2)
 // 传动装置
 g.yp=-(g.y0+r.Bp/2)+(r.direct?1:0)
 if(r.direct){
  let m=g.mot=r.motor;g.xm=g.zm=0;g.shim=max(0,m.H+24-g.H);g.zt=-g.H-g.shim
  g.yh=g.y0+r.LcH;g.ymh=g.yh+(r.cpH?.S||2.5);g.yms=-(g.ymh+m.E)
  g.angles=th=>({H:th,M:th,L:-th/r.u,T:-th/r.u})
 }else{
 g.mot=r.motor;g.rail=30;g.zm=-g.H+g.rail+g.mot.H;g.xm=-sqrt(max(1,r.ab**2-g.zm**2));g.yms=g.yp+r.Bp/2
 }
 conveyor(g,task)
 g.sh=[{x:0,b:bH,cap:g.cH,scr:g.scrH,R:g.RbH},{x:r.a,b:bL,cap:g.cL,scr:g.scrL,R:g.RbL}];g.arcs=[[0,g.r1],[r.a,g.r2]];g.top=[0,1];oilLevel(g,r.da2/2)
 return g}
// 输送机一侧的布置，两种方案相同
export function conveyor(g,task){const {r}=g,cp=r.cp
 g.yc1=g.y0+r.Lc+(cp?.S||2.5);g.yc2=g.yc1+r.Lc
 g.frameH=220;g.zf=(g.zt??-g.H)-g.frameH
 g.R=task.D/2;g.bw=max(300,min(500,ceil(task.F*task.v/60)*10));g.dw=g.bw+80;g.yd0=g.yc2+max(96,ceil(3*(cp?.b||0)+(cp?.S||0)+58-r.Lc));g.yd1=g.yd0+g.dw;g.ydm=(g.yd0+g.yd1)/2;g.Lcv=2300
 g.xt=g.a+g.Lcv}
export function oilLevel(g,ra){g.zoil=-ra+g.c.oil;g.zg=max(min(g.zoil,-g.hb-26),-g.H+g.floor+9+36)}

const holesV=(list,r,z0,z1)=>list.map(([x,y])=>cz(r,z0,z1,x,y))
// 生成零件。want 为 item id 集合，空则全部。返回 [{item,mat,spin,solid}]
export const build=(g,want)=>scoped(()=>make(g,want))
// 建模过程中的中间实体在返回后释放
export function scoped(fn){
 arena=new Set();let out;try{out=fn()}finally{let keep=new Set((out||[]).map(p=>p.solid));for(let m of arena)if(!keep.has(m)&&!m.isDeleted())m.delete();arena=null}
 return out}
// 电动机。轴肩在 y0，机体朝 +y；yk、Lk 为键的中点和长度；flip 时整体翻到 −y
function motorBody(g,add,y0,yk,Lk,flip){let m=g.mot,x=g.xm,z=g.zm,put=s=>flip?s.mirror([0,1,0]):s,Lb=m.L-m.E,R=m.HD-m.H>0?min(m.H-4,(m.HD-m.H)*.86):m.H*.9,y1=y0+Lb;R=min(R,m.H-6)
  let fins=[];for(let i=0;i<36;i++)fins.push(box(R-14,R+3,y0+Lb*.12,y0+Lb*.76,-1.3,1.3).rotate([0,i*10,0]));let body=U(cy(R-6,y0+Lb*.1,y0+Lb*.8),...fins,ring([[y0+2,0],[y0+2,R*.5],[y0+10,R*.62],[y0+Lb*.1,R+1],[y0+Lb*.14,R+1],[y0+Lb*.14,0]]),ring([[y0+Lb*.75,0],[y0+Lb*.75,R+5],[y1-14,R+5],[y1,R-8],[y1,0]])).translate([x,0,z])
  let feet=U([m.C,m.C+m.B].map(q=>box(x-m.AB/2,x+m.AB/2,y0+q-20,y0+q+20,z-m.H,z-m.H+12)),box(x-m.AB*.36,x+m.AB*.36,y0+m.C-20,y0+m.C+m.B+20,z-m.H+4,z-R*.7)).subtract(U([m.C,m.C+m.B].flatMap(q=>[-1,1].map(s=>cz(m.K/2,z-m.H-1,z-m.H+13,x+s*m.A/2,y0+q)))))
  // 脚板上方给螺栓头与垫圈留出装拆通道，避免内肋侵入。
  const d=m.K>12?12:10
  const access=U([m.C,m.C+m.B].flatMap(q=>[-1,1].map(s=>cz(T.hexS[d][0]*.62+1.5,z-m.H+12,z-m.H+57,x+s*m.A/2,y0+q))))
  body=U(body,feet,box(x-42,x+42,y0+Lb*.26,y0+Lb*.26+96,z+R-8,z+R+38)).subtract(access).subtract(cy(m.D/2+.2,y0-1,y0+5).translate([x,0,z]));add('motor','motor',null,put(body))
  add('motor','zinc',null,put(U([m.C,m.C+m.B].flatMap(q=>[-1,1].map(s=>bolt(m.K>12?12:10,34).translate([x+s*m.A/2,y0+q,z-m.H+12]))))))
  let kk=T.keyFor(m.D);g.mk=kk;add('motor','shiny','M',put(U(ring([[y0-m.E,0],[y0-m.E,m.D/2-1.5],[y0-m.E+1.5,m.D/2],[y0+4,m.D/2],[y0+4,0]]).subtract(keyBody(Lk,kk.b,20,yk,m.D/2-kk.t1)),keyBody(Lk,kk.b,kk.h,yk,m.D/2-kk.t1)).translate([x,0,z])))}

// 第一步仅预览电机本身。轴伸上的键按可用长度居中示意，装配时再由带轮或联轴器确定。
export function motorPreview(id,flip=false){
 const mot=T.motors.find(m=>m.id===id)
 if(!mot)throw new RangeError('请先选择有效的电动机型号。')
 const g={mot,xm:0,zm:0,angles:th=>({M:th})}
 const parts=scoped(()=>{
  const out=[],add=(item,mat,spin,solid)=>out.push({item,mat,spin,solid})
  motorBody(g,add,0,-mot.E/2,T.keyL.filter(l=>l<=mot.E-5).pop(),flip)
  return out
 })
 return {g,parts}
}

// 两种方案共用的零件。g 需给出 sh（各轴 x、轴承、端盖）、arcs（箱体轮廓圆）、top（窥视孔所在切线）、zoil、zg、shim
export function kit(g,out,want){
 const {c,r,a}=g,add=(item,mat,spin,solid,x)=>out.push({item,mat,spin,solid,...x}),W=k=>!want||want.has(k),beam=box
 // 大齿轮，齿槽朝 −x，与小齿轮 0 相位的齿对应
 const wheel=(z,m,b,d,kk)=>{let b2=b/2,df=m*z-2.5*m,da=m*z+2*m,s=gearBody(z,m,-b2,b2,PI+PI/z),R=df/2-max(8,3*m),Rh=d*.8,web=b*.3/2
  if(da>160&&R-Rh>18){let rec=y=>ring([[y[0],Rh],[y[1],Rh+2],[y[1],R-2],[y[0],R]]);s=s.subtract(rec([-b2-.01,-web])).subtract(rec([b2+.01,web]));let ho=(R-Rh)*.3,rc=(R+Rh)/2;for(let i=0;i<6;i++)s=s.subtract(cy(ho,-b2,b2,rc*cos(i*PI/3+.5),rc*sin(i*PI/3+.5),40))}
  s=s.subtract(cy(d/2,-b2-1,b2+1,0,0,96));if(kk)s=s.subtract(box(-kk.b/2,kk.b/2,-b2-1,b2+1,0,d/2+kk.t2));return s}
 const sling=(d,D,x,ya,yb)=>{let ro=d/2+(D-d)*.1,dy=max(g.Wi+1.5,ya+1),th=min(6,yb-1.5-dy);let p=th>=3?[[ya,d/2],[yb,d/2],[yb,ro],[dy+th,ro],[dy+th,D/2-1.5],[dy,D/2-1.5],[dy,ro],[ya,ro]]:[[ya,d/2],[yb,d/2],[yb,ro],[ya,ro]];return ring(p).translate([x,0,0])}
 const mir=s=>s.mirror([0,1,0])
 const brg=(item,b,x,spin)=>{let rm=(b.d+b.D)/4,rb=(b.D-b.d)*.155,h=b.B/2,ti=(b.D-b.d)*.17,n=max(7,round(2*PI*rm/(rb*2.55))),ym=g.yb+h
  let groove=ring(circ(0,0,rb*1.04,24).map(([y,q])=>[y,q+rm])),oR=tube(b.D/2,b.D/2-ti,-h,h).subtract(groove),iR=tube(b.d/2+ti,b.d/2,-h,h).subtract(groove)
  let balls=[];for(let i=0;i<n;i++)balls.push(M.sphere(rb,20).translate([rm*cos(2*PI*i/n),0,rm*sin(2*PI*i/n)]))
  let cage=tube(rm+rb*.35,rm-rb*.35,-h*.42,-h*.42+1.6)
  for(let s of [-1,1]){let mv=m=>m.translate([x,s*ym,0]);add(item,'race',null,mv(oR));add(item,'race',spin,mv(iR));add(item,'ball',spin,mv(U(balls)));add(item,'cage',spin,mv(cage.subtract(U(balls))))}}
 // 箱体
 const bores=()=>U(g.sh.map(({x,b})=>[cy(b.D/2,-g.ys-1,-g.Wi+1,x,0,96),cy(b.D/2,g.Wi-1,g.ys+1,x,0,96)]))
 const bosses=()=>U(g.sh.map(({x,R})=>[cy(R,-g.ys,-g.Wi,x,0,96),cy(R,g.Wi,g.ys,x,0,96)]))
 const screws=(D,cd,x,d,fn)=>[-1,1].flatMap(s=>[0,1,2,3].map(i=>{let q=PI/4+i*PI/2,R=(D+cd)/4;return fn(x+R*cos(q),R*sin(q),s)}))
 const tapped=()=>U(g.sh.map(({x:q,b,cap,scr})=>screws(b.D,cap,q,scr,(x,z,s)=>cy(scr/2+.1,s>0?g.ys-24:-g.ys-1,s>0?g.ys+1:-g.ys+24,x,z,20))))
 const sideB=[-1,1].flatMap(s=>g.bx.map(x=>[x,s*g.by]))
 const lugs=(z0,z1)=>[-1,1].map(s=>s>0?box(g.lug0,g.lug1,g.Wi+1,g.ys-5,z0,z1):box(g.lug0,g.lug1,-g.ys+5,-g.Wi-1,z0,z1))
 const rrect=(x0,x1,y0,y1,z0,z1,q)=>{let p=[];[[x0+q,y0+q,PI],[x1-q,y0+q,-PI/2],[x1-q,y1-q,0],[x0+q,y1-q,PI/2]].forEach(([x,y,s])=>{for(let k=0;k<=8;k++)p.push([x+q*cos(s+PI/16*k),y+q*sin(s+PI/16*k)])});return M.extrude([p],z1-z0).translate([0,0,z0])}
 const boltsHoles=(z0,z1)=>[...holesV(sideB,c.bs/2+.75,z0,z1),...holesV(g.eb,c.be/2+.5,z0,z1),...holesV(g.pins,5.02,z0,z1)]
 const zoil=g.zoil,xw=g.xr+c.delta
 const [xA,rA]=g.arcs[g.top[0]],[xB,rB]=g.arcs[g.top[1]],[xF,rF]=g.arcs[0],[xE,rE]=g.arcs.at(-1),grow=q=>g.arcs.map(([x,r])=>[x,r+q])
 if(W('base')){let H=g.H,d=c.delta
  let s=U(box(g.xl-d,xw,-g.Wo,g.Wo,-H,0),rrect(g.xl-d-4,xw+4,-g.foy,g.foy,-H,-H+g.ft,14),rrect(g.fx0,g.fx1,-g.fy,g.fy,-g.bfl,0,12),lugs(-g.hb,0),bosses(),
   g.sh.flatMap(({x,R})=>[-1,1].map(q=>q>0?box(x-d*.45,x+d*.45,g.Wo-1,g.ys-14,-H+2,-R+4):box(x-d*.45,x+d*.45,-g.ys+14,-g.Wo+1,-H+2,-R+4))),
   cx(17,xw-1,xw+5,0,-H+g.floor+9),cx(21,xw-1,xw+5,0,g.zg)).trimByPlane([0,0,-1],0)
  s=s.subtract(U(box(g.xl,g.xr,-g.Wi,g.Wi,-H+g.floor,5),bores(),tapped(),...boltsHoles(-H/2,5),cx(8.1,g.xr-2,xw+9,0,-H+g.floor+9),cx(12.1,g.xr-2,xw+9,0,g.zg),holesV(g.fbx.flatMap(x=>[[x,-g.fby],[x,g.fby]]),c.bf/2+1,-H-1,-H+g.ft+1),box(g.xl+20,g.xr-20,-g.foy-1,g.foy+1,-H-1,-H+4)))
  add('base','cast',null,s)}
 // 箱盖
 const slope=asin((rB-rA)/(xB-xA)),nn=[-sin(slope),cos(slope)],pA=[xA+(rA+c.delta)*nn[0],(rA+c.delta)*nn[1]],pB=[xB+(rB+c.delta)*nn[0],(rB+c.delta)*nn[1]],Lt=hypot(pB[0]-pA[0],pB[1]-pA[1]),wl=max(50,min(110,Lt*.62)),ww=max(40,min(90,2*g.Wi-16)),wc=[(pA[0]+pB[0])/2,(pA[1]+pB[1])/2]
 const onTop=m=>m.rotate([0,-slope*180/PI,0]).translate([wc[0],0,wc[1]])
 if(W('cover')){let d=c.delta,ro1=rF+d,ro2=rE+d
  let ear=(x0,dir)=>{let zt=dir<0?ro1*.62:ro2*.45;let xe=dir<0?xF-sqrt(max(0,ro1**2-zt**2)):xE+sqrt(max(0,ro2**2-zt**2));let p=[[xe-dir*16,2],[x0,2],[x0,16],[xe+dir*20,zt+6],[xe-dir*16,zt+14]];return ey(p,-d,d).subtract(cy(9,-d-1,d+1,xe+dir*(6),zt*.62,24))}
  let s=U(hullN(grow(d),-g.Wo,g.Wo),rrect(g.fx0,g.fx1,-g.fy,g.fy,0,g.bfl,12),lugs(0,g.hb),bosses(),ear(g.xl-d-g.K*.75,-1),ear(g.xr+d+g.K*.75,1),onTop(box(-wl/2,wl/2,-ww/2,ww/2,-d*.9,4))).trimByPlane([0,0,1],0)
  s=s.subtract(U(hullN(g.arcs,-g.Wi,g.Wi),bores(),tapped(),...boltsHoles(-5,g.hb+60),onTop(box(-wl/2+14,wl/2-14,-ww/2+14,ww/2-14,-60,5)),onTop(U([-1,1].flatMap(i=>[-1,1].map(j=>cz(3.1,-6,5,i*(wl/2-7),j*(ww/2-7),16))))),cz(5.1,-1,g.bfl+1,...g.jack)))
  add('cover','cast',null,s,{cover:1})}
 if(W('dowel'))add('dowel','shiny',null,U(g.pins.map(([x,y])=>M.cylinder(2*g.bfl+10,4.7,5,24).translate([x,y,-g.bfl-2]))))
 const through=(item,points,d,L,z,h)=>{
  const b=bolt(d,L),n=nutSet(d)
  add(item,'zinc',null,U(points.map(([x,y])=>b.translate([x,y,z]))),{role:'bolt'})
  add(item,'zinc',null,U(points.map(([x,y])=>n.translate([x,y,z-h]))),{role:'nut'})
 }
 if(W('sideBolts'))through('sideBolts',sideB,c.bs,2*g.hb+c.bs*1.5+4,g.hb,2*g.hb)
 if(W('edgeBolts'))through('edgeBolts',g.eb,c.be,2*g.bfl+c.be*1.5+3,g.bfl,2*g.bfl)
 // 端盖。side=-1 为带轮侧
 const cap=(item,b,x,side,ds,cd,sc)=>{let y0=g.ys+1,e=g.e,yi=g.yb+b.B+.3,ri=b.D/2-max(6,b.D*.09),R=cd/2,p,fl=y0+e
  if(ds){let rh=ds/2+.6;p=[[yi,ri],[y0-4,ri],[y0-4,rh],[fl,rh],[fl,R-1],[fl-1,R],[y0,R],[y0,b.D/2-.05],[yi,b.D/2-.05]]}
  else p=[[yi,ri],[y0-1,ri],[y0-1,0],[fl-2,0],[fl-2,ri-4],[fl,ri-2],[fl,R-1],[fl-1,R],[y0,R],[y0,b.D/2-.05],[yi,b.D/2-.05]]
  let m=ring(p,96),qs=[0,1,2,3].map(i=>[(b.D+cd)/4*cos(PI/4+i*PI/2),(b.D+cd)/4*sin(PI/4+i*PI/2)])
  m=m.subtract(U(qs.map(([u,v])=>cy(sc/2+.5,y0-1,fl+1,u,v,20))))
  let gas=tube(R,b.D/2+.1,g.ys,g.ys+1).subtract(U(qs.map(([u,v])=>cy(sc/2+.5,g.ys-1,g.ys+2,u,v,20))))
  let sb=bolt(sc,28).rotate([-90,0,0]),scr=U(qs.map(([u,v])=>sb.translate([u,fl,v])))
  let pose=q=>(side<0?q.mirror([0,1,0]):q).translate([x,0,0])
  if(ds){let gr=ring([[y0-1,ds/2+.2],[y0+5,ds/2+.2],[y0+6.2,ds/2+5.5],[y0-2.2,ds/2+5.5]]);m=m.subtract(gr);add(item,'felt',null,pose(gr.subtract(cy(ds/2+.15,y0-4,fl,0,0))))}
  add(item,'cap',null,pose(m));add(item,'gasket',null,pose(gas));add(item,'zinc',null,pose(scr))}
 // 附件
 if(W('peep')){const bores=U([-1,1].flatMap(i=>[-1,1].map(j=>cz(3.3,3,11,i*(wl/2-7),j*(ww/2-7),24))))
  let p=box(-wl/2,wl/2,-ww/2,ww/2,5,10).subtract(bores).subtract(cz(6,4,11));let sc=bolt(6,10).translate([0,0,10]);add('peep','deep',null,onTop(p));add('peep','zinc',null,onTop(U([-1,1].flatMap(i=>[-1,1].map(j=>sc.translate([i*(wl/2-7),j*(ww/2-7),0]))))));add('peep','gold',null,onTop(U(cz(9,10,15,0,0),hex(24,7).translate([0,0,15]),M.cylinder(12,13,13,32).translate([0,0,22]),M.cylinder(3,13,10,32).translate([0,0,34])).subtract(U(cx(2.2,-20,20,0,28),cx(2.2,-20,20,0,28).rotate([0,0,90])))));add('peep','gasket',null,onTop(box(-wl/2,wl/2,-ww/2,ww/2,4,5).subtract(box(-wl/2+14,wl/2-14,-ww/2+14,ww/2-14,3,6)).subtract(bores)))}
 if(W('gauge')){let x=xw+5;add('gauge','gold',null,U(cx(12,x-7,x+.1,0,g.zg),cx(19,x,x+8,0,g.zg).subtract(cx(11,x-1,x+9,0,g.zg))));add('gauge','glass',null,cx(10.9,x+1,x+6,0,g.zg))}
 if(W('drain')){let x=xw+5,z=-g.H+g.floor+9;add('drain','zinc',null,U(cx(8,x-12,x+2.1,0,z),cx(13,x,x+2,0,z),hex(19,9).rotate([0,90,0]).translate([x+2,0,z])))}
 if(W('jack'))add('jack','zinc',null,bolt(10,g.bfl+6-1).translate([g.jack[0],g.jack[1],g.bfl+6]))
 if(W('oil'))add('oil','oil',null,box(g.xl+.3,g.xr-.3,-g.Wi+.3,g.Wi-.3,-g.H+g.floor+.1,zoil))
 if(W('foot'))through('foot',g.fbx.flatMap(x=>[-1,1].map(y=>[x,y*g.fby])),c.bf,g.ft+12+g.shim+c.bf*1.4+3,-g.H+g.ft,g.ft+12+g.shim)
 const motor=(y0,yk,Lk,flip)=>motorBody(g,add,y0,yk,Lk,flip)
 // 联轴器。近端半联轴器在 y0～y0+L 的轴上，远端半联轴器孔径可不同；flip 时整体翻到 −y
 const couple=(item,spin,cp,x,y0,near,far,lk,flip)=>{const put=s=>flip?mir(s):s,[d,L,kk]=near,S=cp.S,yf=y0+L+S
  const half=([d,L,kk],s)=>{let f=cp.b;let p=ring([[0,0],[0,cp.D/2-1.5],[-1.5,cp.D/2],[-f,cp.D/2],[-f,cp.Dh/2],[-L+1.5,cp.Dh/2],[-L,cp.Dh/2-1.5],[-L,0]],96);p=p.subtract(U(cy(d/2,-L-1,1),box(-kk.b/2,kk.b/2,-L-1,1,0,d/2+kk.t2)));let n=cp.D>100?6:4,rp=(cp.D+cp.Dh)/4,dp=(cp.D-cp.Dh)*.2;p=p.subtract(U(Array.from({length:n},(_,i)=>cy(dp,-f-1,1,rp*cos(2*PI*i/n+.3),rp*sin(2*PI*i/n+.3),28))));return s>0?p.translate([x,y0+L,0]):p.mirror([0,1,0]).translate([x,yf,0])}
  let n=cp.D>100?6:4,rp=(cp.D+cp.Dh)/4,dp=(cp.D-cp.Dh)*.2-.15;add(item,'coupling',spin,put(half(near,1)),{role:'near'});add(item,'coupling',spin,put(half(far,-1)),{role:'far'});add(item,'nylon',spin,put(U(Array.from({length:n},(_,i)=>cy(dp,yf-S-cp.b+1,yf+cp.b-1,x+rp*cos(2*PI*i/n+.3),rp*sin(2*PI*i/n+.3),28)))));add(item,'key',spin,put(keyBody(lk,kk.b,kk.h,y0+L/2-1,d/2-kk.t1,x)))}
 const cpGuard=(cp,x,y0,y1)=>{let R=cp.D/2+16;add('guard','guard',null,tube(R,R-3,y0,y1,x,0,72).trimByPlane([0,0,1],-R*.35),{role:'arch'})}
 // 输送机
 const convey=()=>{
 const kC=T.keys.find(k=>k.id===c.kC),dsh=c.dL1,x0=a,xt=g.xt,yL=g.yd0-30,yR=g.yd1+30,Rt=g.R,topZ=Rt
 if(W('stand')){let p=[];for(let y of [yL-24,yR-26]){p.push(box(x0+Rt+70,xt-Rt-60,y,y+50,-62,-12));let z0=-62;p.push(box(x0-60,x0+Rt+90,y,y+50,-62,-42),box(xt-Rt-80,xt+60,y,y+50,-62,-42));for(let x of [x0-40,x0+Rt+80,(x0+xt)/2,xt-20])p.push(box(x-25,x+25,y,y+50,g.zf,z0+1),box(x-45,x+45,y-15,y+65,g.zf,g.zf+10));p.push(box(x0-40,xt-20,y+14,y+36,g.zf+90,g.zf+120))}
  for(let x of [x0+Rt+80,(x0+xt)/2,xt-20])p.push(x<xt-Rt-40&&box(x-20,x+20,yL,yR,-62,-32),box(x-20,x+20,yL,yR,g.zf+90,g.zf+120))
  add('stand','frame',null,U(p))}
 const pillow=(x,y)=>U(box(x-54,x+54,y-19,y+19,-42,-26),cy(36,y-19,y+19,x),box(x-32,x+32,y-19,y+19,-30,0)).subtract(cy(dsh/2+4.2,y-20,y+20,x))
 const drumB=(R,ya,yb,x,drive)=>{let y0=g.yd0,y1=g.yd1;let s=[[ya,y0-40,dsh/2+(drive?0:4)],[y0-40,y1+40,dsh/2+4]];return U(shaft(s,1.5),tube(R,R-10,y0,y1,0,0,128),tube(R-9,dsh/2,y0+14,y0+26),tube(R-9,dsh/2,y1-26,y1-14)).translate([x,0,0])}
 g.ysh=g.yc1
 if(W('drum')){let s=[[g.yc1,g.yc2+6,dsh/2],[g.yc2+6,yR+24,dsh/2+4]];let sh=shaft(s,1.5);if(kC){sh=sh.subtract(keyBody(c.lC,kC.b,20,g.yc1+r.Lc/2+1,dsh/2-kC.t1));sh=U(sh,keyBody(c.lC,kC.b,kC.h,g.yc1+r.Lc/2+1,dsh/2-kC.t1))}
  add('drum','drum','L',U(sh,tube(Rt,Rt-10,g.yd0,g.yd1,0,0,128),tube(Rt-9,dsh/2+3.9,g.yd0+14,g.yd0+26),tube(Rt-9,dsh/2+3.9,g.yd1-26,g.yd1-14)).translate([a,0,0]));add('drum','cast',null,U(pillow(a,yL),pillow(a,yR)))}
 if(W('tail')){add('tail','drum','T',U(shaft([[yL-24,yR+24,dsh/2+4]],1.5),tube(Rt,Rt-10,g.yd0,g.yd1,0,0,128),tube(Rt-9,dsh/2+3.9,g.yd0+14,g.yd0+26),tube(Rt-9,dsh/2+3.9,g.yd1-26,g.yd1-14)).translate([xt,0,0]));add('tail','cast',null,U(pillow(xt,yL),pillow(xt,yR)))}
 g.rol=[];for(let i=1;i<=5;i++)g.rol.push(a+Rt+90+(g.Lcv-2*Rt-180)*(i-.5)/5)
 if(W('rollers')){let R=30,z=topZ-R-1;g.rolR=R;add('rollers','steel',null,U(g.rol.map(x=>tube(R,8,g.yd0+10,g.yd1-10,x,z,40))),{roll:1});let b=[];for(let x of g.rol){b.push(cy(7.8,yL-20,yR+20,x,z,24));for(let y of [yL-14,yR+4])b.push(box(x-16,x+16,y,y+10,-12,z+14).subtract(cy(7.9,y-1,y+11,x,z,24)))}add('rollers','zinc',null,U(b))}
 g.cloop=loop(a,0,Rt+4,xt,0,Rt+4,20)
 if(W('cbelt')){let y0=g.ydm-g.bw/2,y1=y0+g.bw;add('cbelt','cbelt',null,hull2(a,0,Rt+8,xt,0,Rt+8,y0,y1).subtract(hull2(a,0,Rt+.2,xt,0,Rt+.2,y0-1,y1+1)),{soft:1})}
 if(W('bin')){let y0=g.ydm-g.bw/2-50,y1=g.ydm+g.bw/2+50,x1=a-Rt-40,x0=x1-330;add('bin','deep',null,box(x0,x1,y0,y1,g.zf,g.zf+230).subtract(box(x0+8,x1-8,y0+8,y1-8,g.zf+10,g.zf+240)))}}
 return {add,W,beam,wheel,sling,mir,brg,cap,motor,couple,cpGuard,convey,xw}}
function make(g,want){
 const {c,r}=g,out=[],{bH,bL,cp}=r,{add,W,beam,wheel,sling,mir,brg,cap,motor,couple,cpGuard,convey,xw}=kit(g,out,want)
 const kP=T.keys.find(k=>k.id===c.kP),kG=T.keys.find(k=>k.id===c.kG),kC=T.keys.find(k=>k.id===c.kC),a=r.a
 const ybo=b=>g.yb+b.B
 // 高速轴（齿轮轴）
 const bHo=ybo(bH),bLo=ybo(bL),sh=6
 if(W('pinion')){let s=[[-(g.y0+r.Bp-2),-g.y0,c.dH1/2],[-g.y0,-bHo,c.dH2/2],[-bHo,-(c.b1/2+sh),c.dH3/2],[-(c.b1/2+sh),c.b1/2+sh,min(c.dH4/2,r.df1/2)],[c.b1/2+sh,bHo+1,c.dH3/2]]
  let body=shaft(s,1.5);if(c.dH4>r.df1)body=U(body,tube(c.dH4/2,2,-(c.b1/2+sh),-c.b1/2),tube(c.dH4/2,2,c.b1/2,c.b1/2+sh))
  body=U(body,gearBody(c.z1,c.m,-c.b1/2,c.b1/2,0));if(kP)body=body.subtract(keyBody(c.lP,kP.b,20,g.yp,c.dH1/2-kP.t1))
  add('pinion','gear1','H',body)}
 // 低速轴
 if(W('shaftL')){let s=[[-bLo-1,-(c.b2/2+10),c.dL3/2],[-(c.b2/2+10),-c.b2/2,c.dL5/2],[-c.b2/2,c.b2/2-2,c.dL4/2],[c.b2/2-2,bLo,c.dL3/2],[bLo,g.y0,c.dL2/2],[g.y0,g.y0+r.Lc-2,c.dL1/2]]
  let b=shaft(s,1.8);if(kG)b=b.subtract(keyBody(c.lG,kG.b,20,-1,c.dL4/2-kG.t1));if(kC)b=b.subtract(keyBody(c.lC,kC.b,20,g.y0+r.Lc/2-1,c.dL1/2-kC.t1))
  add('shaftL','shaft','L',b.translate([a,0,0]))}
 if(W('gearKey')&&kG)add('gearKey','key','L',keyBody(c.lG,kG.b,kG.h,-1,c.dL4/2-kG.t1,a))
 if(W('gear'))add('gear','gear2','L',wheel(c.z2,c.m,c.b2,c.dL4,kG).translate([a,0,0]))
 // 挡油环、轴承、端盖
  if(W('slingH')){let s=sling(c.dH3,bH.D,0,c.b1/2+sh,g.yb);add('slingH','sleeve','H',s);add('slingH','sleeve','H',mir(s))}
 if(W('slingL')){let p=sling(c.dL3,bL.D,a,c.b2/2,g.yb),q=mir(sling(c.dL3,bL.D,a,c.b2/2+10,g.yb));add('slingL','sleeve','L',p);add('slingL','sleeve','L',q)}
 // 轴承

 if(W('bearingH'))brg('bearingH',bH,0,'H');if(W('bearingL'))brg('bearingL',bL,a,'L')
 if(W('capHo'))cap('capHo',bH,0,-1,c.dH2,g.cH,g.scrH);if(W('capHb'))cap('capHb',bH,0,1,0,g.cH,g.scrH)
 if(W('capLo'))cap('capLo',bL,a,1,c.dL2,g.cL,g.scrL);if(W('capLb'))cap('capLb',bL,a,-1,0,g.cL,g.scrL) // 机座
 if(r.direct){
 if(W('frame')){let m=g.mot,t=12,z=g.zt,zf=g.zf,yf=[g.yms-m.C-m.B,g.yms-m.C],x0=min(-m.AB/2-40,g.fbx[0]-60,g.xl-c.delta-30),x1=max(g.fx1,xw)+20,y0=yf[0]-60,y1=g.foy+14
  let parts=[box(x0,x1,y0,y1,z-t,z)],xs=[x0,(x0+x1)/2-30,x1-60],feet=g.fbx.flatMap(x=>[[x,-g.fby],[x,g.fby]])
  for(let y of [y0,y1-60])parts.push(beam(x0,x1,y,y+60,z-100,z-t+1).subtract(beam(x0-1,x1+1,y===y0?y-1:y+12,y===y0?y+48:y+61,z-88,z-t-10)))
  parts.push(beam(x0,x1,-g.foy-70,-g.foy-10,z-90,z-t+1));for(let x of xs)parts.push(beam(x,x+60,y0+5,y1-5,z-90,z-t+1))
  for(let x of xs)for(let y of [y0,y1-60])parts.push(beam(x,x+60,y,y+60,zf,z-90),beam(x-15,x+75,y-15,y+75,zf,zf+12))
  if(g.shim>0)parts.push(box(g.fbx[0]-34,g.fbx.at(-1)+34,-g.foy,g.foy,z-1,-g.H))
  add('frame','frame',null,U(parts).subtract(U(holesV(feet,c.bf/2+1,z-t-1,-g.H+1),holesV(feet,T.hexS[c.bf][0]*.62+3,z-101,z-t))))
  // 电动机垫座
  let zt=-m.H,h=zt-z,db=(m.K>12?12:10)/2+.2;for(let y of yf){let b=box(-m.AB/2-20,m.AB/2+20,y-28,y+28,z,zt);if(h>50)b=b.subtract(box(-m.AB/2-8,m.AB/2+8,y-29,y+29,z+12,zt-14));add('frame','deep',null,b.subtract(U([-1,1].map(s=>cz(db,h>50?zt-30:z+1,zt+1,s*m.A/2,y)))))}}
 if(W('motor'))motor(-g.yms,-g.yms-g.mot.E+r.LcM/2,T.keyL.filter(l=>l<=r.LcM-5).pop(),1)
 if(W('couplingH')&&r.cpH&&kP)couple('couplingH','H',r.cpH,0,g.y0,[c.dH1,r.LcH,kP],[g.mot.D,r.LcM,T.keyFor(g.mot.D)],c.lP,1)
 if(W('guard')){cpGuard(r.cpH,0,-(g.ymh+r.LcM+4),-(g.y0-4));cpGuard(r.cp,a,g.y0-4,g.yc2+4)}
 }else{
 if(W('frame')){let mm=g.mot,x0=g.xm-mm.AB/2-40,x1=max(g.fx1,xw)+20,y0=-g.foy-14,y1=max(g.foy,g.yms+mm.C+mm.B+40)+10,z=-g.H,t=12,zf=g.zf
  let xs=[x0,g.xl-c.delta-75,x1-60],parts=[box(x0,x1,y0,y1,z-t,z)]
  for(let y of [y0,y1-60])parts.push(beam(x0,x1,y,y+60,z-100,z-t+1).subtract(beam(x0-1,x1+1,y===y0?y-1:y+12,y===y0?y+48:y+61,z-88,z-t-10)))
  for(let x of xs)parts.push(beam(x,x+60,y0+5,y1-5,z-90,z-t+1));for(let x of xs)for(let y of [y0,y1-60])parts.push(beam(x,x+60,y,y+60,zf,z-90),beam(x-15,x+75,y-15,y+75,zf,zf+12))
  let holes=holesV(g.fbx.flatMap(x=>[[x,-g.fby],[x,g.fby]]),c.bf/2+1,z-t-1,z+1);let ns=T.hexS[c.bf][0]*.62+3;add('frame','frame',null,U(parts).subtract(U(holes,holesV(g.fbx.flatMap(x=>[[x,-g.fby],[x,g.fby]]),ns,z-101,z-t))))
  for(let q of [-1,1])add('frame','deep',null,box(g.xm-mm.AB/2-22,g.xm+mm.AB/2+22,(q<0?g.yms+mm.C:g.yms+mm.C+mm.B)-26,(q<0?g.yms+mm.C:g.yms+mm.C+mm.B)+26,z,z+g.rail).subtract(U([-1,1].map(s=>cz((mm.K>12?12:10)/2+.2,z+2,z+g.rail+1,g.xm+s*mm.A/2,q<0?g.yms+mm.C:g.yms+mm.C+mm.B)))))}
 const pulley=(dd,d,kk,holes)=>{let B=r.Bp,R=dd/2+2.75,h=B/2,ph=(dd<=118?34:38)/2*PI/180,p=[[-h,0],[-h,R]];for(let i=0;i<c.zb;i++){let y=(i-(c.zb-1)/2)*15,w=5.5+2.75*tan(ph),wb=w-(2.75+8.7)*tan(ph);p.push([y-w,R],[y-wb,dd/2-8.7],[y+wb,dd/2-8.7],[y+w,R])}p.push([h,R],[h,0])
  let m=ring(p,128),Rr=dd/2-8.7-8,Rh=d*.95;if(holes&&Rr-Rh>14){let web=max(5,B*.14);for(let s of [-1,1])m=m.subtract(ring([[s*(h+.01),Rh],[s*web,Rh+2],[s*web,Rr-2],[s*(h+.01),Rr]]));let n=dd>300?4:dd>200?6:0,rc=(Rr+Rh)/2,q=(Rr-Rh)*(n===4?.4:.3);for(let i=0;i<n;i++)m=m.subtract(cy(q,-h,h,rc*cos(i*2*PI/n+.4),rc*sin(i*2*PI/n+.4),48))}
  return m.subtract(U(cy(d/2,-h-1,h+1,0,0,96),box(-kk.b/2,kk.b/2,-h-1,h+1,0,d/2+kk.t2)))}
 const washer=(d,y,s)=>{let w=tube(d/2+7,3.2,min(y,y+s*5),max(y,y+s*5));return U(w,bolt(8,1).rotate([s<0?90:-90,0,0]).translate([0,y+s*5,0]),cy(3.1,min(y,y+s*5),max(y,y+s*5)))}
 if(W('pulley1')){add('pulley1','pulley','M',pulley(c.d1,g.mot.D,T.keyFor(g.mot.D)).translate([g.xm,g.yp,g.zm]))}
 if(W('pulley2')&&kP){add('pulley2','pulley','H',pulley(c.d2,c.dH1,kP,1).translate([0,g.yp,0]));add('pulley2','key','H',keyBody(c.lP,kP.b,kP.h,g.yp,c.dH1/2-kP.t1));add('pulley2','zinc','H',washer(c.dH1,g.yp-r.Bp/2,-1))}
 g.vloop=loop(g.xm,g.zm,c.d1/2,0,0,c.d2/2)
 if(W('belt'))for(let i=0;i<c.zb;i++){let y=g.yp+(i-(c.zb-1)/2)*15,w=8*tan(PI/9);add('belt','rubber',null,ofSweep([[2.75,y-6.10],[2.75,y+6.10],[-5.25,y+6.10-w],[-5.25,y-6.10+w]],g.vloop),{soft:1})}
 if(W('guard')){
  // 罩板朝 −y 延伸。保留带轮端原净距 23 mm，并给可能更长的电机轴伸至少 10 mm 轴向净距。
  const rr=26,wall=3,inside=min(g.yp-r.Bp/2-23,g.yms-g.mot.E-10),y0=inside-wall,y1=g.yp+r.Bp/2+9
  const o=hull2(g.xm,g.zm,c.d1/2+rr+8,0,0,c.d2/2+rr,y0,y1)
    .subtract(hull2(g.xm,g.zm,c.d1/2+rr+8-wall,0,0,c.d2/2+rr-wall,inside,y1+1))
  add('guard','guard',null,o)
  cpGuard(cp,a,g.y0-4,g.yc2+4)}
 if(W('motor'))motor(g.yms,g.yp,T.keyL.filter(l=>l<=min(g.mot.E,r.Bp)-4).pop())
 }
 if(W('coupling')&&cp&&kC)couple('coupling','L',cp,a,g.y0,[c.dL1,r.Lc,kC],[c.dL1,r.Lc,kC],c.lC)
 convey()
 return out}
export const spinAxis=(g,s)=>(g.axes||{H:[0,0],L:[g.a,0],M:[g.xm,g.zm],T:[g.xt,0]})[s]
export function spinAngles(g,th){if(g.angles)return g.angles(th);return {H:th,L:-th*g.c.z1/g.c.z2,M:th*g.c.d2/g.c.d1,T:-th*g.c.z1/g.c.z2}} // th 为Ⅰ轴转角
// 干涉检查：不同组件之间实体相交体积
const rigid=p=>!p.soft&&p.item!=='oil'
export const clashCount=parts=>new Set(parts.filter(rigid).map(p=>p.item)).size
export function clash(parts,tol=8){
 parts=parts.filter(rigid)
 const bb=parts.map(p=>p.solid.boundingBox()),bad=[]
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){let p=parts[i],q=parts[j];if(p.item===q.item)continue
  // 包围盒重叠体积是实际交集体积的上界，薄而宽的相交也必须检查。
  const A=bb[i],B=bb[j]
  const overlap=k=>max(0,min(A.max[k],B.max[k])-max(A.min[k],B.min[k]))
  if(overlap(0)*overlap(1)*overlap(2)<=tol)continue
  let x=p.solid.intersect(q.solid),v=x.volume();if(v>tol){let b=x.boundingBox();bad.push({a:p.item,b:q.item,v,at:[0,1,2].map(k=>(b.min[k]+b.max[k])/2)})}x.delete()}
 return bad.sort((a,b)=>b.v-a.v)}
export {M,U,box,cy,cz,ring,tube,shaft,gearBody,keyBody,bolt,holesV}
