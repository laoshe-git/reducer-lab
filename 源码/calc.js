import * as T from './data.js'
const {PI,sqrt,cbrt,hypot,sin,cos,tan,ceil,round,max,min,abs}=Math
export const lerp=(xs,ys,x)=>{let n=xs.length,i=0;while(i<n-2&&x>xs[i+1])i++;return ys[i]+(ys[i+1]-ys[i])*(x-xs[i])/(xs[i+1]-xs[i])}
const pairs=(t,x)=>lerp(t.map(a=>a[0]),t.map(a=>a[1]),x)
export const gcd=(a,b)=>b?gcd(b,a%b):a
export const COSA=cos(PI/9),TANA=tan(PI/9)
export const f=(x,n=1)=>Number.isFinite(x)?(+x.toFixed(n)).toString():'—'
export const num=v=>(typeof v==='number'||typeof v==='string'&&v.trim())&&Number.isFinite(+v)?+v:NaN
export const textChoice=new Set(['motor','mat1','mat2','brgH','brgL','coup','kP','kG','kC'])

// 数值选定项（传动比、系数、尺寸等）都有正值约束。先隔离非法输入，再派生应力等结果。
// 计算项允许有符号值，按对应公式单独核对；未输入的字段由步骤完整性检查处理。
export function designInputs(raw,fieldOf,textChoice){
 const c={},inputChecks=[]
 for(const id of Object.keys(raw)){
  const field=fieldOf[id],v=raw[id]
  c[id]=textChoice.has(id)?v:num(v)
  if(field?.kind!=='num')continue
  const isK=id==='K'||id==='K2'
  if(!(c[id]>0)){
   c[id]=NaN
   if(v!==''&&v!=null||isK)inputChecks.push({step:field.step,field:id,lv:'hard',bad:1,name:field.label,msg:'请输入大于 0 的有限数值。'+(isK?'轻微冲击工况建议取 1.2～1.6。':'')})
  }else if(isK&&(c[id]<1.2||c[id]>1.6)){
   inputChecks.push({step:field.step,field:id,lv:'tip',bad:1,name:field.label,msg:'轻微冲击工况建议取 1.2～1.6。请核对所选工况和载荷系数。'})
  }
 }
 return {c,inputChecks}
}
export const endGapNote='校核下限 8 mm，建议取 10～15 mm'
export function checkEndGap(add,d){
 if(!Number.isFinite(d))return
 if(d<2||d>40)return add(5,'hard',1,'Δ₂','建模范围为 2～40 mm。'+endGapNote+'。',{field:'D2'})
 add(5,'warn',d<8,'端面间隙 Δ₂','端面到内壁的距离过小，容易碰撞。'+endGapNote+'。',{val:d+' mm',limit:'≥ 8 mm（建议 10～15 mm）',part:'pinion',field:'D2'})
 if(d>=8&&(d<10||d>15))add(5,'tip',1,'Δ₂ 选取','已满足下限。建议取 10～15 mm，过大会增加轴的支点距和弯矩。')
}
// d_min 与载荷的立方根成正比。即使额定工况合格，也要向负载试验返回余量。
export function checkShaftSize(add,d,mn,name,part){
 if(d>0&&mn>0&&Number.isFinite(mn))add(4,'warn',d<mn,name,
  '估算最小直径超过已选轴径，请增大轴径并复核相邻零件。',
  {part,val:f(mn,3)+' mm',limit:'≤ '+d+' mm',sf:(d/mn)**3})
}

// 由任务和学生的选择推出全部中间量。缺项得 NaN，不会抛错。
export function derive(task,raw,direct=null){
 const {c,inputChecks}=designInputs(raw,direct?.fieldOf||fieldOf,direct?.textChoice||textChoice)
 const {F,v,D}=task,r={task,c,inputChecks}
 r.life=(task.years||6)*(task.hours||2400)
 r.Pw=F*v/1000;r.eta=direct?.ETA??T.ETA;r.Pd=r.Pw/r.eta;r.nw=60000*v/(PI*D)
 let m=r.motor=T.motors.find(x=>x.id===c.motor),nm=m?.n??NaN
 r.itot=nm/r.nw
 if(direct){
  r.direct=true;r.ig=r.igReal=r.itot;r.ibReal=1
  r.n1=r.n1Plan=nm;r.P1=.99*r.Pd;r.T1=r.T1Plan=9550*r.P1/nm
  r.FQ=0;r.LcH=r.Bp=T.hubL(c.dH1);r.LcM=T.hubL(m?.D)
  r.cpH=T.couplings.find(k=>k.id===c.coupH);r.TcH=1.5*r.T1
 }else{
 r.ig=r.itot/c.ib
 // 第一步只校核预分配。各后续步骤使用标准带轮实际直径比（与无滑差试车一致）。
 r.P1=r.Pd*.96;r.n1Plan=nm/c.ib;r.T1Plan=9550*r.P1/r.n1Plan
 r.ibReal=c.d2/c.d1;r.igReal=r.itot/r.ibReal
 r.n1=nm/r.ibReal;r.T1=9550*r.P1/r.n1
 // 带
 r.Pc=1.1*(m?.P??NaN);r.vb=PI*c.d1*nm/60000
 r.L0=2*c.a0+PI/2*(c.d1+c.d2)+(c.d2-c.d1)**2/4/c.a0
 r.ab=c.a0+(c.Ld-r.L0)/2
 r.alpha=180-57.3*(c.d2-c.d1)/r.ab
 r.P0=lerp(T.P0n,T.P0.map(p=>lerp(T.beltD1,p,c.d1)),nm);r.dP0=lerp(T.P0n,T.dP0,nm)
 r.Ka=pairs(T.Kalpha,r.alpha);r.KL=pairs(T.KL,c.Ld)
 r.zc=r.Pc/((r.P0+r.dP0)*r.Ka*r.KL)
 r.F0=500*r.Pc/(c.zb*r.vb)*(2.5/r.Ka-1)+T.qA*r.vb**2
 r.FQ=2*c.zb*r.F0*sin(r.alpha*PI/360)
 r.Bp=(c.zb-1)*15+20
 }
 // 齿轮
 let g1=T.gearMats[c.mat1],g2=T.gearMats[c.mat2]
 r.sHp=min(g1?.sH??NaN,g2?.sH??NaN)/T.SH;r.sF1p=(g1?.sF??NaN)/T.SF;r.sF2p=(g2?.sF??NaN)/T.SF
 r.u=c.z2/c.z1;let t=r.T1*1000
 r.d1min=cbrt(2*c.K*t/c.phid*(r.u+1)/r.u*(671/Math.SQRT2/r.sHp)**2)
 r.dg1=c.m*c.z1;r.dg2=c.m*c.z2;r.a=(r.dg1+r.dg2)/2
 r.da1=r.dg1+2*c.m;r.da2=r.dg2+2*c.m;r.df1=r.dg1-2.5*c.m;r.df2=r.dg2-2.5*c.m
 r.sH=671*sqrt(c.K*t/(c.b2*r.dg1**2)*(r.u+1)/r.u)
 let Y=z=>lerp(T.YZ,T.YFa,z)*lerp(T.YZ,T.YSa,z),s0=2*c.K*t/(c.b2*c.m**2*c.z1)
 r.YFa1=lerp(T.YZ,T.YFa,c.z1);r.YSa1=lerp(T.YZ,T.YSa,c.z1);r.YFa2=lerp(T.YZ,T.YFa,c.z2);r.YSa2=lerp(T.YZ,T.YSa,c.z2)
 r.sF1=s0*Y(c.z1);r.sF2=s0*Y(c.z2)
 r.n2=r.n1/r.u;r.P2=r.P1*.99*.97;r.T2=9550*r.P2/r.n2;r.vg=PI*r.dg1*r.n1/60000
 // 轴
 r.dHmin=110*cbrt(r.P1/r.n1)*1.05;r.dLmin=110*cbrt(r.P2/r.n2)*1.05
 r.bH=T.bearings.find(b=>b.id===c.brgH);r.bL=T.bearings.find(b=>b.id===c.brgL)
 r.cp=T.couplings.find(b=>b.id===c.coup);r.Tca=1.5*r.T2;r.Lc=T.hubL(c.dL1)
 // 箱体与布置
 r.delta0=.025*r.a+1;r.df0=.036*r.a+12
 let C=T.boltC[c.bs]||[NaN,NaN];r.C1=C[0];r.C2=C[1]
 r.Ls=c.delta+C[0]+C[1]+6
 let BH=r.bH?.B??NaN,BL=r.bL?.B??NaN,off=2*(c.D2+c.D3)
 r.LH=c.b1+off+BH;r.LL=c.b1+off+BL
 r.lq=r.Ls+27-c.D3-BH/2+r.Bp/2
 r.Lmax=max(r.Ls)
 // 校核
 r.Ft=2*t/r.dg1;r.Fr=r.Ft*TANA;r.Fn=r.Ft/COSA
 r.RH=r.FQ*(r.LH+r.lq)/r.LH+r.Fn/2;r.RL=r.Fn/2
 let life=(b,n,R)=>1e6/60/n*((b?.C??NaN)*1000/(1.2*R))**3
 r.LhH=life(r.bH,r.n1,r.RH);r.LhL=life(r.bL,r.n2,r.RL)
 r.MH=direct?r.Fn*r.LH/4:r.FQ*r.lq;r.MeH=hypot(r.MH,.6*t);r.seH=r.MeH/(.1*(direct?c.dH4:c.dH3)**3)
 r.ML=r.Fn*r.LL/4;r.MeL=hypot(r.ML,600*r.T2);r.seL=r.MeL/(.1*c.dL4**3)
 let key=(id,L,d,T2)=>{let k=T.keys.find(k=>k.id===id);return k?2*T2*1000/(d*k.h/2*(L-k.b)):NaN}
 r.spP=key(c.kP,c.lP,c.dH1,r.T1);r.spG=key(c.kG,c.lG,c.dL4,r.T2);r.spC=key(c.kC,c.lC,c.dL1,r.T2)
 // 实际整机
 r.iReal=r.ibReal*r.u;r.n2r=r.n2;r.vReal=PI*D*r.n2r/60000;r.ev=(r.vReal-v)/v
 return r
}

export const mk=list=>list.map(x=>({v:x,t:String(x)}))
export const S=(id,step,label,opt,note,unit='')=>({id,step,kind:'pick',label,opt,note,unit})
export const N=(id,step,label,unit,note)=>({id,step,kind:'num',label,unit,note})
// tol 为相对允差
export const Q=(id,step,label,unit,key,form,sub,tol=.02,dec=1)=>({id,step,kind:'calc',label,unit,key,form,sub,tol,dec})
export const steps=[
 {n:1,name:'电动机与运动参数',lead:'由工作机所需功率和转速选择电动机，计算总传动比，并按预分配带传动比估算Ⅰ轴转速和转矩。'},
 {n:2,name:'V 带传动',lead:'按电动机额定功率设计 A 型普通 V 带。选好标准带轮后，后续计算按实际直径比进行。'},
 {n:3,name:'齿轮传动',lead:'按带轮实际直径比修正Ⅰ轴参数，再按接触强度设计齿轮并校核齿根弯曲强度。'},
 {n:4,name:'轴、轴承与联轴器',lead:'按扭转强度估算最小直径，再由轴端向内依次确定各轴段直径。'},
 {n:5,name:'箱体与轴向布置',lead:'由齿轮向外依次确定箱体内壁、轴承、轴承盖和带轮的位置，得出支点距和悬臂长度。'},
 {n:6,name:'轴、轴承和键的校核',lead:'按实际支点距校核轴、轴承和键。不满足要求时，返回前面的步骤修改。'}]
export const mats=Object.entries(T.gearMats).map(([v,m])=>({v,t:`${m.name}　σ_{Hlim}=${m.sH}　σ_{FE}=${m.sF}`.replace(/_\{(.*?)\}/g,'$1')}))
export const keyopt=T.keys.slice(1).map(k=>({v:k.id,t:`${k.id}　轴径 >${k.lo}～${k.hi}`}))
export const brg=T.bearings.map(b=>({v:b.id,t:`${b.id}　${b.d}×${b.D}×${b.B}　C=${b.C} kN`}))
export const fields=[
 Q('Pw',1,'滚筒所需功率 P_{w}','kW','Pw','P_{w}=Fv/1000',r=>`${r.task.F}×${r.task.v}÷1000`,.01,2),
 Q('nw',1,'滚筒转速 n_{w}','r/min','nw','n_{w}=60000v/(πD)',r=>`60000×${r.task.v}÷(π×${r.task.D})`,.01),
 Q('eta',1,'总效率 η','','eta','η=η_{带}η_{轴承}²η_{齿轮}η_{联}η_{筒}，依次为 0.96、0.99、0.97、0.99、0.96',()=>'0.96×0.99²×0.97×0.99×0.96',.01,3),
 Q('Pd',1,'电动机所需功率 P_{d}','kW','Pd','P_{d}=P_{w}/η',r=>`${f(r.Pw,2)}÷${f(r.eta,3)}`,.015,2),
 S('motor',1,'电动机型号',T.motors.map(m=>({v:m.id,t:`${m.id}　${m.P} kW　${m.n} r/min　轴 ⌀${m.D}`})),'额定功率不小于 P_{d}，且不宜过大'),
 Q('itot',1,'总传动比 i','','itot','i=n_{电}/n_{w}',r=>`${f(r.motor?.n,0)}÷${f(r.nw)}`,.01,2),
 N('ib',1,'预分配 V 带传动比 i_{带}','','一般 2～4，并让 i_{带}<i_{齿}，否则大带轮过大'),
 Q('ig',1,'预分配齿轮传动比 i_{齿}','','ig','i_{齿}=i/i_{带}',r=>`${f(r.itot,2)}÷${f(r.c.ib,2)}`,.01,2),
 Q('n1',1,'Ⅰ 轴预估转速 n_{Ⅰ}','r/min','n1Plan','n_{Ⅰ}=n_{电}/i_{带}',r=>`${f(r.motor?.n,0)}÷${f(r.c.ib,2)}`,.01),
 Q('T1',1,'Ⅰ 轴预估转矩 T_{Ⅰ}','N·m','T1Plan','T=9550P/n，P_{Ⅰ}=0.96P_{d}',r=>`9550×${f(r.P1,2)}÷${f(r.n1Plan)}`,.02),

 S('d1',2,'小带轮基准直径 d_{1}',mk(T.beltD1),'A 型最小 75，取大些可减小弯曲应力','mm'),
 S('d2',2,'大带轮基准直径 d_{2}',mk(T.beltD2),'接近 i_{带}d_{1} 的标准值','mm'),
 Q('vb',2,'带速 v','m/s','vb','v=πd_{1}n_{电}/60000',r=>`π×${r.c.d1}×${f(r.motor?.n,0)}÷60000`,.015,2),
 N('a0',2,'初定中心距 a_{0}','mm','0.7(d_{1}+d_{2})～2(d_{1}+d_{2})'),
 Q('L0',2,'计算带长 L_{0}','mm','L0','L_{0}=2a_{0}+π(d_{1}+d_{2})/2+(d_{2}−d_{1})²/(4a_{0})',r=>`2×${r.c.a0}+π×${r.c.d1+r.c.d2}÷2+${r.c.d2-r.c.d1}²÷${4*r.c.a0}`,.01,0),
 S('Ld',2,'基准长度 L_{d}',T.KL.map(([v,k])=>({v,t:`${v}　K_L=${k}`})),'选最接近 L_{0} 的标准值','mm'),
 Q('ab',2,'实际中心距 a','mm','ab','a≈a_{0}+(L_{d}−L_{0})/2',r=>`${r.c.a0}+(${r.c.Ld}−${f(r.L0,0)})÷2`,.01,0),
 Q('alpha',2,'小带轮包角 α_{1}','°','alpha','α_{1}=180°−57.3°(d_{2}−d_{1})/a',r=>`180−57.3×${r.c.d2-r.c.d1}÷${f(r.ab,0)}`,.01),
 Q('zc',2,'计算根数','根','zc','z≥1.1P_{额}/[(P_{0}+ΔP_{0})K_{α}K_{L}]，P_{0}、K_{α} 查表插值',r=>`${f(r.Pc,2)}÷[(${f(r.P0,2)}+${f(r.dP0,2)})×${f(r.Ka,2)}×${f(r.KL,2)}]`,.03,2),
 S('zb',2,'取用根数 z',mk([1,2,3,4,5,6,7]),'向上取整','根'),
 Q('F0',2,'单根初拉力 F_{0}','N','F0','F_{0}=500·P_{c}/(zv)·(2.5/K_{α}−1)+qv²，P_{c}=1.1P_{额}，q=0.105',r=>`500×${f(r.Pc,2)}÷(${r.c.zb}×${f(r.vb,2)})×(2.5÷${f(r.Ka,2)}−1)+0.105×${f(r.vb,2)}²`,.03,0),
 Q('FQ',2,'轴上压力 F_{Q}','N','FQ','F_{Q}=2zF_{0}sin(α_{1}/2)',r=>`2×${r.c.zb}×${f(r.F0,0)}×sin(${f(r.alpha/2)}°)`,.03,0),

 S('mat1',3,'小齿轮材料',mats,'小齿轮受载次数多，硬度应高 30～50 HBW'),
 S('mat2',3,'大齿轮材料',mats,''),
 Q('sHp',3,'许用接触应力 [σ_{H}]','MPa','sHp','[σ_{H}]=σ_{Hlim}/S_{H}，取两轮较小者，S_{H}=1.1',r=>`${f(r.sHp*1.1,0)}÷1.1`,.015,0),
 N('z1',3,'小齿轮齿数 z_{1}','','软齿面 20～40，不得小于 17'),
 N('z2',3,'大齿轮齿数 z_{2}','','≈i·d_{1}·z_{1}/d_{2}（d 为带轮直径），与 z_{1} 互质为好'),
 N('K',3,'载荷系数 K','','必须大于 0，轻微冲击建议 1.2～1.6'),
 N('phid',3,'齿宽系数 φ_{d}','','对称布置 0.8～1.4'),
 Q('d1min',3,'小轮最小分度圆直径','mm','d1min','d_{1}≥³√[2KT_{Ⅰ}/φ_{d}·(u+1)/u·(474.5/[σ_{H}])²]，T_{Ⅰ} 用 N·mm',r=>`³√[2×${r.c.K}×${f(r.T1*1000,0)}÷${r.c.phid}×${f(r.u+1,2)}÷${f(r.u,2)}×(474.5÷${f(r.sHp,0)})²]`,.02),
 S('m',3,'模数 m',[...T.modules,...T.modules2].sort((a,b)=>a-b).map(v=>({v,t:v+(T.modules2.includes(v)?'　第二系列':'')})),'m≥d_{1min}/z_{1}，优先第一系列','mm'),
 Q('dg1',3,'小轮分度圆 d_{1}','mm','dg1','d_{1}=mz_{1}',r=>`${r.c.m}×${r.c.z1}`,.002),
 Q('dg2',3,'大轮分度圆 d_{2}','mm','dg2','d_{2}=mz_{2}',r=>`${r.c.m}×${r.c.z2}`,.002),
 Q('a',3,'中心距 a','mm','a','a=m(z_{1}+z_{2})/2',r=>`${r.c.m}×(${r.c.z1}+${r.c.z2})÷2`,.002),
 N('b2',3,'大齿轮宽 b_{2}','mm','≈φ_{d}d_{1}，圆整'),
 N('b1',3,'小齿轮宽 b_{1}','mm','比 b_{2} 宽 5～10'),
 Q('sH',3,'接触应力 σ_{H}','MPa','sH','σ_{H}=671√[KT_{Ⅰ}/(b_{2}d_{1}²)·(u+1)/u]',r=>`671×√[${r.c.K}×${f(r.T1*1000,0)}÷(${r.c.b2}×${f(r.dg1)}²)×${f(r.u+1,2)}÷${f(r.u,2)}]`,.02,0),
 Q('sF1',3,'小轮齿根应力 σ_{F1}','MPa','sF1','σ_{F}=2KT_{Ⅰ}Y_{Fa}Y_{Sa}/(b_{2}m²z_{1})',r=>`2×${r.c.K}×${f(r.T1*1000,0)}×${f(r.YFa1,2)}×${f(r.YSa1,2)}÷(${r.c.b2}×${r.c.m}²×${r.c.z1})`,.03),
 Q('sF2',3,'大轮齿根应力 σ_{F2}','MPa','sF2','σ_{F2}=σ_{F1}·Y_{Fa2}Y_{Sa2}/(Y_{Fa1}Y_{Sa1})',r=>`${f(r.sF1)}×${f(r.YFa2,2)}×${f(r.YSa2,2)}÷(${f(r.YFa1,2)}×${f(r.YSa1,2)})`,.03),
 Q('n2',3,'Ⅱ 轴转速 n_{Ⅱ}','r/min','n2','n_{Ⅱ}=n_{Ⅰ}z_{1}/z_{2}',r=>`${f(r.n1)}×${r.c.z1}÷${r.c.z2}`,.01),
 Q('T2',3,'Ⅱ 轴转矩 T_{Ⅱ}','N·m','T2','T_{Ⅱ}=9550P_{Ⅱ}/n_{Ⅱ}，P_{Ⅱ}=0.99×0.97P_{Ⅰ}',r=>`9550×${f(r.P2,2)}÷${f(r.n2)}`,.02),

 Q('dHmin',4,'高速轴最小直径','mm','dHmin','d≥110·³√(P_{Ⅰ}/n_{Ⅰ})，有键槽再加大 5%',r=>`110×³√(${f(r.P1,2)}÷${f(r.n1)})×1.05`,.02),
 S('dH1',4,'高速轴　带轮段',mk(T.shaftD.filter(d=>d>=16&&d<=45)),'不小于上面的最小直径','mm'),
 S('dH2',4,'高速轴　密封段',mk(T.shaftD.filter(d=>d>=18&&d<=52)),'带轮由此轴肩定位','mm'),
 S('dH3',4,'高速轴　轴承段',mk([20,25,30,35,40,45,50]),'等于轴承内径','mm'),
 S('dH4',4,'高速轴　轴环',mk(T.shaftD.filter(d=>d>=24&&d<=64).concat(44).sort((a,b)=>a-b)),'小于小齿轮齿根圆直径','mm'),
 S('brgH',4,'高速轴轴承',brg,'承受带的压力，通常寿命较短'),
 Q('dLmin',4,'低速轴最小直径','mm','dLmin','d≥110·³√(P_{Ⅱ}/n_{Ⅱ})，有键槽再加大 5%',r=>`110×³√(${f(r.P2,2)}÷${f(r.n2)})×1.05`,.02),
 Q('Tca',4,'联轴器计算转矩 T_{ca}','N·m','Tca','T_{ca}=K_{A}T_{Ⅱ}，K_{A}=1.5',r=>`1.5×${f(r.T2)}`,.02,0),
 S('coup',4,'弹性柱销联轴器',T.couplings.map(c=>({v:c.id,t:`${c.id}　${c.Tn} N·m　孔 ${c.d0}～${c.d1}`})),'转矩、转速、孔径三项都要满足'),
 S('dL1',4,'低速轴　联轴器段',mk(T.shaftD.filter(d=>d>=24&&d<=60)),'同时在联轴器孔径范围内','mm'),
 S('dL2',4,'低速轴　密封段',mk(T.shaftD.filter(d=>d>=28&&d<=65)),'联轴器由此轴肩定位','mm'),
 S('dL3',4,'低速轴　轴承段',mk([30,35,40,45,50,55]),'等于轴承内径','mm'),
 S('dL4',4,'低速轴　齿轮段',mk(T.shaftD.filter(d=>d>=32&&d<=70)),'略大于轴承段，方便装入','mm'),
 S('dL5',4,'低速轴　轴环',mk(T.shaftD.filter(d=>d>=38)),'高出齿轮段 0.07～0.1d','mm'),
 S('brgL',4,'低速轴轴承',brg,''),

 Q('delta0',5,'壁厚计算值','mm','delta0','δ=0.025a+1',r=>`0.025×${f(r.a)}+1`,.02),
 S('delta',5,'取用壁厚 δ',mk([6,8,10,12]),'不小于 8','mm'),
 Q('df0',5,'地脚螺栓直径计算值','mm','df0','d_{f}=0.036a+12',r=>`0.036×${f(r.a)}+12`,.02),
 S('bf',5,'地脚螺栓',[16,20,24].map(v=>({v,t:'M'+v})),'向上取标准值'),
 S('bs',5,'轴承旁连接螺栓',[10,12,16,20].map(v=>({v,t:`M${v}　C₁+C₂=${T.boltC[v][0]+T.boltC[v][1]}`})),'约 0.75d_{f}'),
 S('be',5,'箱缘连接螺栓',[8,10,12,16].map(v=>({v,t:'M'+v})),'约 0.5～0.6d_{f}'),
 N('D1',5,'大齿轮齿顶到内壁 Δ_{1}','mm','≥1.2δ，且不小于 10'),
 N('D2',5,'小齿轮端面到内壁 Δ_{2}','mm',endGapNote),
 N('D3',5,'轴承内端面到内壁 Δ_{3}','mm','脂润滑 8～12（需装挡油环），油润滑 3～5'),
 N('Db',5,'大齿轮齿顶到箱底','mm','30～50，避免搅起沉渣'),
 N('oil',5,'大齿轮浸油深度','mm','约一个齿高，不小于 10'),
 Q('Ls',5,'轴承座长度 L_{座}','mm','Ls','L_{座}=δ+C_{1}+C_{2}+6（C 由轴承旁螺栓定）',r=>`${r.c.delta}+${r.C1}+${r.C2}+6`,.005,0),
 Q('LH',5,'高速轴支点距 L_{Ⅰ}','mm','LH','L=b_{1}+2(Δ_{2}+Δ_{3})+B（B 为轴承宽）',r=>`${r.c.b1}+2×(${r.c.D2}+${r.c.D3})+${r.bH?.B}`,.01,0),
 Q('LL',5,'低速轴支点距 L_{Ⅱ}','mm','LL','L=b_{1}+2(Δ_{2}+Δ_{3})+B',r=>`${r.c.b1}+2×(${r.c.D2}+${r.c.D3})+${r.bL?.B}`,.01,0),
 Q('lq',5,'带轮悬臂长 l_{Q}','mm','lq','l_{Q}=L_{座}+27−Δ_{3}−B/2+B_{轮}/2，B_{轮}=15(z−1)+20。27 为垫片、轴承盖、螺钉头和拆装空间',r=>`${f(r.Ls,0)}+27−${r.c.D3}−${(r.bH?.B||0)/2}+${r.Bp/2}`,.01),

 Q('Ft',6,'齿轮圆周力 F_{t}','N','Ft','F_{t}=2T_{Ⅰ}/d_{1}',r=>`2×${f(r.T1*1000,0)}÷${f(r.dg1)}`,.02,0),
 Q('Fr',6,'齿轮径向力 F_{r}','N','Fr','F_{r}=F_{t}tan20°',r=>`${f(r.Ft,0)}×0.364`,.02,0),
 Q('RH',6,'高速轴近端轴承载荷','N','RH','F_{r}=F_{Q}(L_{Ⅰ}+l_{Q})/L_{Ⅰ}+F_{t}/(2cos20°)，按最不利相加',r=>`${f(r.FQ,0)}×(${r.LH}+${f(r.lq)})÷${r.LH}+${f(r.Ft,0)}÷1.879`,.03,0),
 Q('LhH',6,'高速轴轴承寿命','h','LhH','L_{h}=10⁶/(60n)·(C/P)³，P=1.2F_{r}',r=>`10⁶÷(60×${f(r.n1)})×(${(r.bH?.C||0)*1000}÷${f(1.2*r.RH,0)})³`,.09,0),
 Q('seH',6,'高速轴近端轴颈 σ_{e}','MPa','seH','σ_{e}=√[(F_{Q}l_{Q})²+(0.6T_{Ⅰ})²]/(0.1d³)，d 为轴承段',r=>`√[${f(r.MH,0)}²+${f(600*r.T1,0)}²]÷(0.1×${r.c.dH3}³)`,.04),
 Q('seL',6,'低速轴齿轮处 σ_{e}','MPa','seL','M=F_{n}L_{Ⅱ}/4，F_{n}=F_{t}/cos20°，σ_{e}=√[M²+(0.6T_{Ⅱ})²]/(0.1d³)',r=>`√[${f(r.ML,0)}²+${f(600*r.T2,0)}²]÷(0.1×${r.c.dL4}³)`,.04),
 S('kP',6,'大带轮键　截面',keyopt,'按带轮段直径查表','mm'),S('lP',6,'大带轮键　长度',mk(T.keyL),'比轮毂短 5～10，轮毂宽 15(z−1)+20','mm'),
 Q('spP',6,'大带轮键 σ_{p}','MPa','spP','σ_{p}=2T/(dkl)，k=h/2，l=L−b',r=>`2×${f(r.T1*1000,0)}÷(${r.c.dH1}×${parseH(r.c.kP)/2}×${r.c.lP-parseInt(r.c.kP)})`,.02),
 S('kG',6,'大齿轮键　截面',keyopt,'按齿轮段直径查表','mm'),S('lG',6,'大齿轮键　长度',mk(T.keyL),'比 b_{2} 短 5～10','mm'),
 Q('spG',6,'大齿轮键 σ_{p}','MPa','spG','σ_{p}=2T/(dkl)，用 T_{Ⅱ}',r=>`2×${f(r.T2*1000,0)}÷(${r.c.dL4}×${parseH(r.c.kG)/2}×${r.c.lG-parseInt(r.c.kG)})`,.02),
 S('kC',6,'联轴器键　截面',keyopt,'按联轴器段直径查表','mm'),S('lC',6,'联轴器键　长度',mk(T.keyL),'比半联轴器毂长（J 型）短 5～10','mm'),
 Q('spC',6,'联轴器键 σ_{p}','MPa','spC','σ_{p}=2T/(dkl)，用 T_{Ⅱ}',r=>`2×${f(r.T2*1000,0)}÷(${r.c.dL1}×${parseH(r.c.kC)/2}×${r.c.lC-parseInt(r.c.kC)})`,.02),
]
export function parseH(s){return +String(s).split('×')[1]}
export const fieldOf=Object.fromEntries(fields.map(x=>[x.id,x]))
export const defaults={K:'1.4',phid:'1'}
export function calcOK(fd,r,raw){let v=num(raw[fd.id]),e=r[fd.key];return Number.isFinite(v)&&Number.isFinite(e)&&abs(v-e)<=max(abs(e)*fd.tol,.51*10**-fd.dec)}

// 设计检查。hard 装不起来；warn 能装，试车会暴露问题；tip 仅提醒。sf 为载荷倍率余量，part 用于在三维里点亮。
export function checks(r){
 const c=r.c,o=[...r.inputChecks],has=(...a)=>a.every(x=>typeof x==='string'?x:Number.isFinite(x))
 const add=(step,lv,bad,name,msg,x={})=>o.push({step,lv,bad,name,msg,...x})
 const lim=(step,name,val,limit,unit,sf,part,fix,dec=0)=>add(step,'warn',!(val<=limit),name,fix,{val:f(val,dec)+unit,limit:'≤ '+f(limit,dec)+unit,sf,part})
 // 1
 if(r.motor){
  add(1,'warn',r.motor.P<r.Pd,'电动机功率','额定功率小于所需功率，会长期过载发热。应选用额定功率较大的电动机。',{val:f(r.Pd,2)+' kW',limit:'≤ '+r.motor.P+' kW',sf:r.motor.P/r.Pd,part:'motor'})
  if(r.motor.P>1.8*r.Pd)add(1,'tip',1,'电动机偏大','额定功率超过所需功率 1.8 倍，长期轻载，效率和功率因数都低。')}
 if(has(c.ib)){if(c.ib<2||c.ib>4)add(1,'tip',1,'带传动比','常用 2～4。');if(has(r.ig)&&(r.ig<2.5||r.ig>6))add(1,'tip',1,'齿轮传动比',`一级圆柱齿轮常用 3～5，现在是 ${f(r.ig,2)}。`)}
 // 2
 if(has(c.d1,c.d2)){
  if(has(r.ibReal,r.n1,r.T1))add(2,'info',false,'按实际带轮修正Ⅰ轴','',{val:'直径比 '+f(r.ibReal,4)+'，转速 '+f(r.n1,2)+' r/min，转矩 '+f(r.T1,2)+' N·m'})
  if(has(c.ib)&&abs(r.ibReal/c.ib-1)>.03)add(2,'tip',1,'带轮直径比',`d₂/d₁=${f(c.d2/c.d1,2)}，和分配的 ${c.ib} 相差超过 3%。后续按实际直径比计算，请复核齿数和带速。`)
  if(r.motor){let w=(c.d1-17.4-r.motor.D)/2-3.3;if(w<4)add(2,'warn',1,'小带轮壁厚',`电动机轴 ⌀${r.motor.D}，键槽顶部到轮槽底部仅 ${f(w)} mm，带轮强度不足。应增大 d₁。`,{part:'pulley1',val:f(w)+' mm',limit:'≥ 4 mm'})}}
 if(has(r.vb)&&(r.vb<5||r.vb>25))add(2,'warn',1,'带速','应在 5～25 m/s。过低则有效拉力大、根数多，过高则离心力大。',{val:f(r.vb,2)+' m/s',limit:'5～25 m/s',part:'belt'})
 if(has(c.a0,c.d1,c.d2)&&(c.a0<.7*(c.d1+c.d2)||c.a0>2*(c.d1+c.d2)))add(2,'tip',1,'初定中心距',`建议 ${f(.7*(c.d1+c.d2),0)}～${2*(c.d1+c.d2)} mm。`)
 if(has(r.ab)&&r.ab<(c.d1+c.d2)/2+15)add(2,'hard',1,'带轮干涉','实际中心距过小，两带轮发生干涉。应选用较长的基准长度。')
 if(has(r.L0)&&abs(c.Ld-r.L0)>120)add(2,'tip',1,'带长','所选标准长度离计算值较远，实际中心距会明显偏离初定值。')
 if(has(r.alpha))add(2,'warn',r.alpha<120,'小带轮包角','包角小于 120°，容易打滑。应增大中心距或减小传动比。',{val:f(r.alpha)+'°',limit:'≥ 120°',part:'belt'})
 if(has(r.zc,c.zb)){
  const sf=c.zb*(r.P0+r.dP0)*r.Ka*r.KL/(1.1*r.Pd)
  const msg=c.zb>=r.zc?'':`按电机额定功率 ${f(r.motor.P,2)} kW 选型，至少需 ${ceil(r.zc)} 根 V 带。按额定工况所需功率 ${f(r.Pd,3)} kW 试车，${sf*1.0001<1?'预计会打滑。':'预计不会打滑，但选型余量不足。'}请增加根数或增大 d₁。`
  add(2,'warn',c.zb<r.zc,'V 带根数',msg,{val:f(r.zc,2)+' 根',limit:'≤ '+c.zb+' 根',sf,part:'belt'})
  if(c.zb>=r.zc+1.05)add(2,'tip',1,'V 带根数偏多','根数过多会增大带轮宽度和悬臂长度，使轴承载荷增大。');if(c.zb>5)add(2,'tip',1,'V 带受力不均','根数一般不超过 5。')}
 // 3
 if(has(c.z1,c.z2)){
  if(c.z1%1||c.z2%1||c.z1<10||c.z2<=c.z1||c.z2>200)add(3,'hard',1,'齿数','齿数应为整数，z₂ 大于 z₁ 且不超过 200，z₁ 至少 10。')
  else if(c.z1<17)add(3,'warn',1,'根切','z₁<17，标准直齿圆柱齿轮会发生根切，齿根强度降低。',{val:'z₁='+c.z1,limit:'≥ 17',part:'pinion'})
  if(gcd(c.z1,c.z2)>1)add(3,'tip',1,'齿数互质',`两轮有公因数 ${gcd(c.z1,c.z2)}，同一对轮齿会反复啮合，磨损不均匀。`)}
 if(has(c.mat1,c.mat2)&&T.gearMats[c.mat1].hb<T.gearMats[c.mat2].hb+30)add(3,'tip',1,'齿面硬度','小齿轮应比大齿轮高 30～50 HBW。')
 if(has(c.phid)&&(c.phid<.6||c.phid>1.4))add(3,'tip',1,'齿宽系数','软齿面对称布置取 0.8～1.4。')
 if(has(c.m)&&(c.m<2))add(3,'tip',1,'模数偏小','传递动力的齿轮一般 m≥2。')
 if(has(c.b1,c.b2)){if(c.b2<15||c.b1>200)add(3,'hard',1,'齿宽','齿宽超出可用范围 15～200 mm。');if(c.b1<c.b2)add(3,'warn',1,'小轮齿宽','小齿轮齿宽应大于大齿轮，以保证全齿宽啮合。',{part:'pinion',val:c.b1+' mm',limit:'≥ '+(c.b2+5)+' mm'});else if(c.b1-c.b2<5||c.b1-c.b2>10)add(3,'tip',1,'两轮齿宽差','一般取 5～10 mm。')}
 if(has(r.sH,r.sHp))lim(3,'齿面接触强度',r.sH,r.sHp,' MPa',(r.sHp/r.sH)**2,'gear','齿面可能发生点蚀。应增大分度圆直径或中心距，也可提高齿面硬度。')
 if(has(r.sF1,r.sF1p))lim(3,'小齿轮齿根弯曲强度',r.sF1,r.sF1p,' MPa',r.sF1p/r.sF1,'pinion','轮齿可能发生疲劳折断。应增大模数。')
 if(has(r.sF2,r.sF2p))lim(3,'大齿轮齿根弯曲强度',r.sF2,r.sF2p,' MPa',r.sF2p/r.sF2,'gear','轮齿可能发生疲劳折断。应增大模数。')
 // 4
 const up=(ids,name)=>{let v=ids.map(i=>c[i]);if(has(...v)&&v.some((x,i)=>i&&x<=v[i-1]))add(4,'hard',1,name,'轴径应由轴端向内依次增大，否则零件无法装入或没有轴肩定位。')}
 up(['dH1','dH2','dH3','dH4'],'高速轴各段直径');up(['dL1','dL2','dL3','dL4','dL5'],'低速轴各段直径')
 checkShaftSize(add,c.dH1,r.dHmin,'高速轴最小直径','pinion')
 checkShaftSize(add,c.dL1,r.dLmin,'低速轴最小直径','shaftL')
 for(let [b,d,n] of [[r.bH,c.dH3,'高速轴'],[r.bL,c.dL3,'低速轴']])if(b&&has(d)&&b.d!==d)add(4,'hard',1,n+'轴承内径',`${b.id} 内径 ${b.d} mm，轴承段直径为 ${d} mm，尺寸不符。`)
 for(let [a,b,n,t] of [['dH1','dH2','高速轴带轮','带轮'],['dL1','dL2','低速轴联轴器','联轴器'],['dL4','dL5','低速轴齿轮','齿轮']])if(has(c[a],c[b])&&c[b]>c[a]&&(c[b]-c[a])/2<.06*c[a])add(4,'tip',1,n+'轴肩',`轴肩高度仅 ${(c[b]-c[a])/2} mm，用于${t}定位，宜取 0.07～0.1d。`)
 if(has(c.dH4,r.df1)&&c.dH4>r.df1)add(4,c.dH4>r.dg1?'hard':'warn',1,'轴环与小齿轮',`轴环 ⌀${c.dH4} 大于齿根圆 ⌀${f(r.df1)}，滚齿时刀具会与轴环干涉。应减小轴环直径，或增大小齿轮。`,{part:'pinion',val:'⌀'+c.dH4,limit:'≤ ⌀'+f(r.df1)})
 for(let [b,d,n] of [[r.bH,c.dH4,'高速轴'],[r.bL,c.dL5,'低速轴']])if(b&&has(d)&&d>=b.D-4)add(4,'hard',1,n+'轴环过大',`轴环 ⌀${d} 接近轴承外径 ⌀${b.D}，挡油环无法安装。`)
 if(r.cp&&has(c.dL1)&&(c.dL1<r.cp.d0||c.dL1>r.cp.d1))add(4,'hard',1,'联轴器孔径',`${r.cp.id} 的孔径是 ${r.cp.d0}～${r.cp.d1} mm，与轴径 ⌀${c.dL1} 不符。`)
 if(r.cp&&has(r.Tca))lim(4,'联轴器转矩',r.Tca,r.cp.Tn,' N·m',r.cp.Tn/r.Tca,'coupling','公称转矩不足，柱销可能被剪断或压溃。应选用较大型号。')
 // 5
 if(has(c.delta))add(5,'warn',c.delta<max(8,r.delta0),'箱体壁厚','铸件壁厚过小，不易铸造，刚度也不足。',{val:c.delta+' mm',limit:'≥ '+f(max(8,r.delta0),0)+' mm',part:'base'})
 if(has(c.bf)&&c.bf<r.df0)add(5,'warn',1,'地脚螺栓','小于计算值，连接强度不足。',{val:'M'+c.bf,limit:'≥ '+f(r.df0)+' mm',part:'base'})
 if(has(c.bf,c.bs,c.be)&&!(c.bf>=c.bs&&c.bs>=c.be))add(5,'tip',1,'螺栓大小次序','一般地脚＞轴承旁＞箱缘。')
 if(has(c.D1,c.delta)){if(c.D1<3||c.D1>60)add(5,'hard',1,'Δ₁','取值 3～60 mm。');else if(c.D1<max(10,1.2*c.delta)-.01)add(5,'warn',1,'齿顶间隙 Δ₁','大齿轮齿顶圆到箱体内壁的距离过小，受铸造误差影响可能与箱体碰撞。',{val:c.D1+' mm',limit:'≥ '+f(max(10,1.2*c.delta))+' mm',part:'gear'})}
 checkEndGap(add,c.D2)
 if(has(c.D3)){if(c.D3<2||c.D3>25)add(5,'hard',1,'Δ₃','取值 2～25 mm。')
  else if(has(r.vg)&&r.vg<2&&c.D3<8)add(5,'warn',1,'轴承润滑',`齿轮圆周速度只有 ${f(r.vg,2)} m/s，飞溅润滑不足，轴承应采用脂润滑并加挡油环，Δ₃ 需 8～12。`,{val:c.D3+' mm',limit:'≥ 8 mm',part:'bearingH'})}
 if(has(c.D2,c.D3,c.b1,c.b2)){let sp=c.b1/2+c.D2+c.D3;if(sp-c.b2/2-10<4||c.D2+c.D3-6<4)add(5,'hard',1,'挡油环安装空间','轴环外侧到轴承内端面不足 4 mm。应增大 Δ₂ 或 Δ₃，并使小齿轮宽于大齿轮。')}
 if(has(c.Db)){if(c.Db<5||c.Db>150)add(5,'hard',1,'齿顶到箱底','取值 5～150 mm。');else if(c.Db<30)add(5,'warn',1,'油池深度','齿顶到箱底的距离过小，会搅起沉渣。',{val:c.Db+' mm',limit:'≥ 30 mm',part:'base'})}
 if(has(c.oil,r.da2)){let lo=max(10,2.25*c.m);if(c.oil<lo-.01)add(5,'warn',1,'浸油深度','齿轮浸油不足，齿面得不到润滑。',{val:c.oil+' mm',limit:'≥ '+f(lo)+' mm',part:'gear'});else if(c.oil>r.da2/6)add(5,'warn',1,'浸油深度','浸油过深，搅油损失大，油温升高。',{val:c.oil+' mm',limit:'≤ '+f(r.da2/6,0)+' mm',part:'gear'})
  if(c.oil>r.da2/2-r.bL?.D/2)add(5,'hard',1,'油面过高','油面高于轴承座孔下缘。')}
 if(r.bH&&r.bL&&has(c.D3,r.Ls)&&r.Ls<c.D3+max(r.bH.B,r.bL.B)+5)add(5,'hard',1,'轴承座长度不足',`装入轴承后，轴承盖止口长度不足。应增大轴承旁螺栓直径或减小 Δ₃。`)
 if(r.bH&&r.bL&&has(r.a)){let g=r.a-capD(r.bH.D)/2-capD(r.bL.D)/2;if(g<2)add(5,'hard',1,'轴承盖干涉',`中心距 ${f(r.a)} mm，两轴承盖外径之和的一半为 ${f(r.a-g)} mm，发生干涉。应增大中心距，或选用外径较小的轴承。`)
  else{let e=r.a-(r.bH.D+r.bL.D)/2,h=c.bs+1.5;if(has(c.bs)&&e<h+16)add(5,'hard',1,'轴承座孔间距',`两轴承座孔之间仅 ${f(e)} mm，无法布置 M${c.bs} 螺栓。`)}}
 // 6
 // 固定电机与带轮后，初拉力按额定功率确定。加载只改变齿轮力和扭矩，
 // 不应把带轮引起的弯矩、轴承载荷固定项也按相同比例放大。
 if(has(r.seH)){
  const limit=c.mat1==='45正火'?55:c.mat1==='45调质'?60:70
  const maxMoment=limit*.1*c.dH3**3
  const sf=r.direct?limit/r.seH:sqrt(max(0,maxMoment**2-r.MH**2))/(600*r.T1)
  lim(6,'高速轴弯扭合成',r.seH,limit,' MPa',sf,'pinion','轴颈处应力超过许用值。应增大轴承段直径或缩短悬臂。',1)
 }
 if(has(r.seL))lim(6,'低速轴弯扭合成',r.seL,60,' MPa',60/r.seL,'shaftL','应增大齿轮段直径。',1)
 for(let [k,b,n,p] of [['LhH',r.bH,'高速轴轴承寿命','bearingH'],['LhL',r.bL,'低速轴轴承寿命','bearingL']])if(b&&has(r[k])){
  const ratio=cbrt(r[k]/r.life)
  const sf=k==='LhH'?max(0,1+(ratio-1)*r.RH/(r.Fn/2)):ratio
  add(6,'warn',r[k]<r.life,n,`达不到 ${r.life} h。应选用中系列（63 系列）轴承，或减小带的压力和悬臂长度。`,{val:f(r[k],0)+' h',limit:'≥ '+r.life+' h',sf,part:p})
 }
 for(let [k,l,d,hub,n,sp,lm,p] of [['kP','lP',c.dH1,r.Bp,r.direct?'高速轴联轴器键':'大带轮键','spP',r.direct?120:60,r.direct?'couplingH':'pulley2'],['kG','lG',c.dL4,c.b2,'大齿轮键','spG',120,'gearKey'],['kC','lC',c.dL1,r.Lc,'联轴器键','spC',120,'coupling']]){
  if(has(c[k],d)){let K=T.keyFor(d);if(K&&K.id!==c[k])add(6,'hard',1,n+'截面',`⌀${d} 的轴应配 ${K.id} 的键，所选截面尺寸不符。`)}
  if(has(c[l],hub)){if(c[l]>hub-2)add(6,'hard',1,n+'长度',`轮毂只有 ${hub} mm，${c[l]} mm 的键伸出轮毂，影响轴向定位。`);else if(hub-c[l]>22)add(6,'tip',1,n+'长度','键长明显小于轮毂宽度，工作长度不足。')}
  if(has(c[k],c[l])&&c[l]<=parseInt(c[k])+4)add(6,'hard',1,n+'长度','键长过小，没有足够的工作长度。')
  else if(has(r[sp]))lim(6,n+'挤压强度',r[sp],lm,' MPa',lm/r[sp],p,'应增大键长或轮毂宽度，仍不满足时采用两个键。',1)}
 if(has(r.ev))add(6,'warn',abs(r.ev)>.05+1e-10,'输送带速度','按实际传动比计算的带速误差超过允许值。应调整齿数或带轮直径。',{val:(r.ev>0?'+':'')+f(r.ev*100,1)+'%',limit:'±5%',part:'drum'})
 return o
}
// 某项不满足时，真正该回去改的步骤
export const fixStep=x=>/轴承寿命|弯扭/.test(x.name)?4:x.name==='输送带速度'?3:x.step
export const capD=D=>D+5*(D>=70?8:6)+ (0)
export const stepFields=n=>fields.filter(x=>x.step===n)
export function stepState(n,task,raw){
 const r=derive(task,raw),fs=stepFields(n)
 const filled=fs.every(x=>raw[x.id]!==undefined&&raw[x.id]!==''),right=fs.every(x=>x.kind!=='calc'||calcOK(x,r,raw))
 const hard=checks(r).filter(x=>x.step===n&&x.lv==='hard'&&x.bad)
 return {filled,right,hard,done:filled&&right&&!hard.length}
}
// 参考方案：供教师演示、预览时补齐后续尺寸，以及自动测试
export function reference(task,direct=null){
 const c={...defaults},put=o=>Object.assign(c,Object.fromEntries(Object.entries(o).map(([k,v])=>[k,String(v)]))),R=()=>derive(task,c,direct)
 let r=R();const pick=(l,t)=>l.reduce((a,b)=>abs(b-t)<abs(a-t)?b:a),ge=(l,t)=>l.find(x=>x>=t-1e-9)??l.at(-1)
 let mo=T.motors.filter(m=>m.id.endsWith(direct?'-6':'-4')).find(m=>m.P>=r.Pd)||(direct?T.motors.at(-1):T.motors[6])
 if(direct){
  put({motor:mo.id,coupH:T.couplings.find(k=>mo.D>=k.d0&&mo.D<=k.d1)?.id});r=R()
 }else{
 put({motor:mo.id,ib:2.8});let d1=mo.P<3.5?90:mo.P<5?100:mo.P<7?112:125
 if(mo.D>30)d1=max(d1,112)
 put({d1,d2:pick(T.beltD2,d1*2.8),a0:500});r=R();put({Ld:pick(T.KL.map(x=>x[0]),r.L0)});r=R();put({zb:ceil(r.zc)})
 }
 let ig=r.igReal,z1=25,z2=round(ig*25);if(gcd(z1,z2)>1)z2++
 put({mat1:'40Cr调质',mat2:'45调质',z1,z2});r=R()
 put({m:ge([2,2.5,3,4,5],r.d1min/z1)});let d=+c.m*z1,b2=round(d);put({b2,b1:b2+5});r=R()
 let e1=ge([22,24,25,28,30,32,35,38],direct?max(r.dHmin+1,r.cpH.d0,mo.D*.8):r.dHmin+1),e2=ge([28,30,32,35,38,40,42,45,48],r.dLmin)
 let chainH=[e1,ge(T.shaftD,e1*1.15)],bd=(x)=>ge([25,30,35,40,45,50,55],x+1)
 put({dH1:chainH[0],dH2:chainH[1],dH3:bd(chainH[1])});let col=min(+c.dH3+9,Math.floor(r.df1/2)*2);put({dH4:[...T.shaftD,44].sort((a,b)=>a-b).filter(x=>x<=col).pop()})
 let s2=ge(T.shaftD,e2*1.15);put({dL1:e2,dL2:s2,dL3:bd(s2)});put({dL4:ge(T.shaftD,+c.dL3+3)});put({dL5:ge(T.shaftD,+c.dL4*1.15)})
 put({brgL:T.bearings.find(b=>b.d===+c.dL3).id});r=R();put({coup:T.couplings.find(k=>k.Tn>=r.Tca&&k.d0<=e2&&k.d1>=e2)?.id||'LX4'})
 put({brgH:T.bearings.filter(b=>b.d===+c.dH3)[0].id});r=R()
 put({delta:ge([8,10,12],r.delta0),bf:ge([16,20,24],r.df0)});put({bs:+c.bf>=20?16:12,be:12,D1:12,D2:12,D3:10,Db:40,oil:max(10,ceil(2.25*+c.m))+2});r=R()
 for(let b of T.bearings.filter(b=>b.d===+c.dH3)){put({brgH:b.id});r=R();if(r.LhH>=r.life)break}
 let kl=h=>T.keyL.filter(x=>x<=h-5).pop()
 put({kP:T.keyFor(+c.dH1).id,lP:kl(r.Bp),kG:T.keyFor(+c.dL4).id,lG:kl(+c.b2),kC:T.keyFor(+c.dL1).id,lC:kl(r.Lc)});r=R()
 for(let x of direct?.fields||fields)if(x.kind==='calc')c[x.id]=f(r[x.key],x.dec)
 return c
}
