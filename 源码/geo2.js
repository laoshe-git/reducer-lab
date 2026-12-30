// 方案二的布置和零件。Ⅰ、Ⅱ、Ⅲ 轴自 −x 向 +x 排列。动力从 −y 侧输入、+y 侧输出。
// 高速级齿轮在 +y 侧，远离输入端；低速级齿轮在 −y 侧，远离输出端。这样轴的弯曲与扭转变形能部分抵消。
import * as T from './data.js'
import {derive,capD} from './calc2.js'
import {M,U,box,cy,cz,ring,tube,shaft,gearBody,keyBody,bolt,holesV,kit,scoped,conveyor,oilLevel,motorPreview as preview} from './geo.js'
export const motorPreview=id=>preview(id,true)
export {init,setMesh,free,clash,clashCount,spinAxis,spinAngles} from './geo.js'
const {PI,sqrt,max,min,ceil,round}=Math

export function layout(task,raw){
 const r=derive(task,raw),c=r.c,{A,B,bH,bM,bL}=r,g={r,c,a:r.a,a1:r.a1,a2:r.a2,e:10}
 g.Wi=r.Lin/2;g.Wo=g.Wi+c.delta;g.ys=g.Wi+r.Ls;g.yb=g.Wi+c.D3
 g.yA=g.Wi-c.D2-c.b1/2;g.yB=-(g.Wi-c.D2-c.b3/2);g.ysd=g.Wi-c.D2+6 // 两级齿宽中点；轴肩位置
 g.sh=[[0,bH],[g.a1,bM],[g.a,bL]].map(([x,b])=>{let cap=capD(b.D);return {x,b,cap,scr:b.D>=70?8:6,R:cap/2+2}})
 // 轴承旁凸台高度：先保证相邻端盖之间放得下螺栓头，再取整
 let [hs]=T.hexS[c.bs],need=hs/sqrt(3)*2+6,hb=30,half=(s,h)=>sqrt(max(0,s.R**2-h*h)),gaps=[[0,1],[1,2]].map(([i,j])=>[g.sh[i],g.sh[j]])
 while(gaps.some(([p,q])=>hb<.92*min(p.R,q.R)&&q.x-p.x-half(p,hb)-half(q,hb)<need))hb+=2
 g.hb=hb;let wr=hs*.62+3,[s0,,s2]=g.sh
 g.bx=[-max(half(s0,hb)+wr,bH.D/2+c.bs/2+8),...gaps.map(([p,q])=>{let u=(p.x+half(p,hb)+q.x-half(q,hb))/2,w=(p.x+p.b.D/2+q.x-q.b.D/2)/2;return (u+w)/2}),g.a+max(half(s2,hb)+wr,bL.D/2+c.bs/2+8)]
 g.by=g.Wo+r.C1;g.lug0=g.bx[0]-r.C2;g.lug1=g.bx[3]+r.C2
 let [k1,k2]=T.boltC[c.be];g.K=k1+k2;g.bfl=round(1.5*c.delta)
 let r1=max(A.da1/2+c.D1,s0.cap/2-c.delta),r2=A.da2/2+c.D1,r3=B.da2/2+c.D1;g.arcs=[[0,r1],[g.a1,r2],[g.a,r3]]
 g.top=r2>r1+(r3-r1)*g.a1/g.a?[1,2]:[0,2]
 g.r1=r1;g.r2=r3;g.xl=-max(r1,r2-g.a1);g.xr=max(g.a+r3,g.a1+r2)
 g.fx0=min(g.xl-c.delta-g.K,g.lug0-24);g.fx1=max(g.xr+c.delta+g.K,g.lug1+24);g.fy=g.Wo+g.K
 let ra=max(A.da2,B.da2)/2;g.floor=14;g.H=ceil((ra+c.Db+g.floor)/5)*5
 let [f1,f2]=T.boltC[c.bf];g.ft=round(2.5*c.delta);g.foy=g.Wo+f1+f2;g.fby=g.Wo+f1;let fw=T.hexS[c.bf][0]*.62+c.delta*.45+3
 g.fbx=[min(g.xl-c.delta+30,-fw),g.a1+g.a2/2,max(g.xr+c.delta-30,g.a+fw)]
 let ye=max(g.Wi*.55,c.delta+T.hexS[c.be][0]*.62+3);g.eb=[];for(let y of [-1,1]){g.eb.push([g.xl-c.delta-k1,y*ye],[g.xr+c.delta+k1,y*ye]);let q=g.xr+c.delta-g.lug1;if(q>46)g.eb.push([g.lug1+q/2,y*(g.Wo+k1)])}
 g.pins=[[g.fx0+11,-(g.fy-12)],[g.fx1-11,g.fy-12]];g.jack=[g.fx1-13,-(g.fy-13)]
 g.y0=g.ys+27
 // 电动机与高速轴同轴。中心高不足时垫高电动机，反过来则垫高减速器
 let m=g.mot=r.motor;g.xm=0;g.zm=0;g.shim=max(0,m.H+24-g.H);g.zt=-g.H-g.shim
 let S=r.cpH?.S||2.5;g.yh=g.y0+r.LcH;g.ymh=g.yh+S;g.yms=-(g.ymh+m.E) // 电动机轴肩
 g.frameH=220;g.zf=g.zt-g.frameH;conveyor(g,task);oilLevel(g,B.da2/2)
 const i1=c.z1/c.z2,i2=i1*c.z3/c.z4
 g.axes={H:[0,0],M:[0,0],N:[g.a1,0],L:[g.a,0],T:[g.xt,0]}
 g.angles=th=>({H:-th,M:-th,N:th*i1,L:-th*i2,T:-th*i2})
 return g}

export const build=(g,want)=>scoped(()=>make(g,want))
function make(g,want){
 const {c,r,a1,a2,a,yA,yB,ysd}=g,out=[],{bH,bM,bL,A,B}=r,k=id=>T.keys.find(k=>k.id===id),kI=k(c.kI),kM=k(c.kM),kG=k(c.kG),kC=k(c.kC)
 const {add,W,beam,wheel,sling,mir,brg,cap,motor,couple,cpGuard,convey,xw}=kit(g,out,want),yo=b=>g.yb+b.B
 // 高速轴（齿轮轴）
 if(W('pinion')){let e0=yA-c.b1/2,e1=yA+c.b1/2,R=min(c.dH4,A.df1)/2
  let b=shaft([[-(g.yh-2),-g.y0,c.dH1/2],[-g.y0,-yo(bH),c.dH2/2],[-yo(bH),-ysd,c.dH3/2],[-ysd,ysd,R],[ysd,yo(bH)+1,c.dH3/2]],1.5)
  if(c.dH4>A.df1)b=U(b,tube(c.dH4/2,2,-ysd,e0),tube(c.dH4/2,2,e1,ysd))
  b=U(b,gearBody(c.z1,c.m1,e0,e1,0));if(kI)b=b.subtract(keyBody(c.lI,kI.b,20,-(g.y0+r.LcH/2-1),c.dH1/2-kI.t1));add('pinion','gear1','H',b)}
 // 中间轴（低速级小齿轮与轴一体），大齿轮从 +y 端装入
 const g2a=yA-c.b2/2,g2b=yA+c.b2/2
 if(W('shaftM')){let e0=yB-c.b3/2,e1=yB+c.b3/2,R=min(c.dM3,B.df1)/2
  let b=shaft([[-yo(bM)-1,-ysd,c.dM1/2],[-ysd,g2a,R],[g2a,g2b-2,c.dM2/2],[g2b-2,yo(bM)+1,c.dM1/2]],1.5)
  if(c.dM3>B.df1)b=U(b,tube(c.dM3/2,2,-ysd,e0),tube(c.dM3/2,2,e1,g2a))
  b=U(b,gearBody(c.z3,c.m2,e0,e1,0));if(kM)b=b.subtract(keyBody(c.lM,kM.b,20,yA-1,c.dM2/2-kM.t1));add('shaftM','gear1','N',b.translate([a1,0,0]))}
 if(W('key2')&&kM)add('key2','key','N',keyBody(c.lM,kM.b,kM.h,yA-1,c.dM2/2-kM.t1,a1))
 if(W('gear2'))add('gear2','gear2','N',wheel(c.z2,c.m1,c.b2,c.dM2,kM).translate([a1,yA,0]))
 // 低速轴，大齿轮从 −y 端装入，中部与齿轮段同径
 const g4a=yB-c.b4/2,g4b=yB+c.b4/2
 if(W('shaftL')){let rl=min(10,g2a-g4b-2)
  let b=shaft([[-yo(bL)-1,g4a+2,c.dL3/2],[g4a+2,g4b,c.dL4/2],[g4b,g4b+rl,c.dL5/2],[g4b+rl,ysd,c.dL4/2],[ysd,yo(bL),c.dL3/2],[yo(bL),g.y0,c.dL2/2],[g.y0,g.y0+r.Lc-2,c.dL1/2]],1.8)
  if(kG)b=b.subtract(keyBody(c.lG,kG.b,20,yB+1,c.dL4/2-kG.t1));if(kC)b=b.subtract(keyBody(c.lC,kC.b,20,g.y0+r.Lc/2-1,c.dL1/2-kC.t1));add('shaftL','shaft','L',b.translate([a,0,0]))}
 if(W('key4')&&kG)add('key4','key','L',keyBody(c.lG,kG.b,kG.h,yB+1,c.dL4/2-kG.t1,a))
 if(W('gear4'))add('gear4','gear2','L',wheel(c.z4,c.m2,c.b4,c.dL4,kG).translate([a,yB,0]))
 // 挡油环、轴承、端盖
 if(W('slingH')){let s=sling(c.dH3,bH.D,0,ysd,g.yb);add('slingH','sleeve','H',s);add('slingH','sleeve','H',mir(s))}
 if(W('slingM')){add('slingM','sleeve','N',sling(c.dM1,bM.D,a1,g2b,g.yb));add('slingM','sleeve','N',mir(sling(c.dM1,bM.D,a1,ysd,g.yb)))}
 if(W('slingL')){add('slingL','sleeve','L',sling(c.dL3,bL.D,a,ysd,g.yb));add('slingL','sleeve','L',mir(sling(c.dL3,bL.D,a,-g4a,g.yb)))}
 if(W('bearingH'))brg('bearingH',bH,0,'H');if(W('bearingM'))brg('bearingM',bM,a1,'N');if(W('bearingL'))brg('bearingL',bL,a,'L')
 const [sH,sM,sL]=g.sh,cp1=(id,s,side,ds)=>W(id)&&cap(id,s.b,s.x,side,ds,s.cap,s.scr)
 cp1('capHo',sH,-1,c.dH2);cp1('capHb',sH,1,0);cp1('capM',sM,-1,0);cp1('capM',sM,1,0);cp1('capLo',sL,1,c.dL2);cp1('capLb',sL,-1,0)
 // 机座：减速器和电动机装在同一台面上
 if(W('frame')){let m=g.mot,t=12,z=g.zt,zf=g.zf,yf=[g.yms-m.C-m.B,g.yms-m.C],x0=min(-m.AB/2-40,g.fbx[0]-60,g.xl-c.delta-30),x1=max(g.fx1,xw)+20,y0=yf[0]-60,y1=g.foy+14
  let parts=[box(x0,x1,y0,y1,z-t,z)],xs=[x0,(x0+x1)/2-30,x1-60],feet=g.fbx.flatMap(x=>[[x,-g.fby],[x,g.fby]])
  for(let y of [y0,y1-60])parts.push(beam(x0,x1,y,y+60,z-100,z-t+1).subtract(beam(x0-1,x1+1,y===y0?y-1:y+12,y===y0?y+48:y+61,z-88,z-t-10)))
  parts.push(beam(x0,x1,-g.foy-70,-g.foy-10,z-90,z-t+1));for(let x of xs)parts.push(beam(x,x+60,y0+5,y1-5,z-90,z-t+1))
  for(let x of xs)for(let y of [y0,y1-60])parts.push(beam(x,x+60,y,y+60,zf,z-90),beam(x-15,x+75,y-15,y+75,zf,zf+12))
  if(g.shim>0)parts.push(box(g.fbx[0]-34,g.fbx[2]+34,-g.foy,g.foy,z-1,-g.H))
  add('frame','frame',null,U(parts).subtract(U(holesV(feet,c.bf/2+1,z-t-1,-g.H+1),holesV(feet,T.hexS[c.bf][0]*.62+3,z-101,z-t))))
  // 电动机垫座
  let zt=-m.H,h=zt-z,db=(m.K>12?12:10)/2+.2;for(let y of yf){let b=box(-m.AB/2-20,m.AB/2+20,y-28,y+28,z,zt);if(h>50)b=b.subtract(box(-m.AB/2-8,m.AB/2+8,y-29,y+29,z+12,zt-14));add('frame','deep',null,b.subtract(U([-1,1].map(s=>cz(db,h>50?zt-30:z+1,zt+1,s*m.A/2,y)))))}}
 if(W('motor'))motor(-g.yms,-g.yms-g.mot.E+r.LcM/2,T.keyL.filter(l=>l<=r.LcM-5).pop(),1)
 if(W('couplingH')&&r.cpH&&kI)couple('couplingH','H',r.cpH,0,g.y0,[c.dH1,r.LcH,kI],[g.mot.D,r.LcM,T.keyFor(g.mot.D)],c.lI,1)
 if(W('coupling')&&r.cp&&kC)couple('coupling','L',r.cp,a,g.y0,[c.dL1,r.Lc,kC],[c.dL1,r.Lc,kC],c.lC)
 if(W('guard')){cpGuard(r.cpH,0,-(g.ymh+r.LcM+4),-(g.y0-4));cpGuard(r.cp,a,g.y0-4,g.yc2+4)}
 convey()
 return out}
// 供啮合检查：[小齿轮所在零件, 大齿轮零件, 小轮轴 x, 中心距, z1, z2]
export const meshes=g=>[['pinion','gear2',0,g.a1,g.c.z1,g.c.z2],['shaftM','gear4',g.a1,g.a2,g.c.z3,g.c.z4]]
