// 方案二：电动机 → 联轴器 → 二级展开式直齿圆柱齿轮减速器 → 联轴器 → 滚筒。接口与 calc.js 相同。
import * as T from './data.js'
import {designInputs,checkEndGap,endGapNote,checkShaftSize,lerp,gcd,COSA,TANA,f,num,mk,S,N,Q,mats,keyopt,brg,parseH,calcOK,capD} from './calc.js'
export {gcd,f,calcOK,capD}
const {PI,sqrt,cbrt,hypot,ceil,round,max,min,abs}=Math
export const textChoice=new Set(['motor','mat1','mat2','mat3','mat4','brgH','brgM','brgL','coupH','coup','kI','kM','kG','kC'])
export const ETA=.99**2*.99**3*.97**2*.96
const Y=z=>lerp(T.YZ,T.YFa,z)*lerp(T.YZ,T.YSa,z)
export const sBend={'45正火':55,'45调质':60} // 其余 70
const lb=m=>sBend[m]||70

export function derive(task,raw){
 const {c,inputChecks}=designInputs(raw,fieldOf,textChoice)
 const {F,v,D}=task,r={task,c,inputChecks}
 r.life=(task.years||6)*(task.hours||2400)
 r.Pw=F*v/1000;r.eta=ETA;r.Pd=r.Pw/r.eta;r.nw=60000*v/(PI*D)
 let m=r.motor=T.motors.find(x=>x.id===c.motor),nm=m?.n??NaN
 r.itot=nm/r.nw;r.i2=r.itot/c.i1
 r.n1=nm;r.P1=r.Pd*.99;r.T1=9550*r.P1/r.n1
 // 一级齿轮的全部结果。q：转矩 N·mm，后缀区分两级
 const stage=(t,z1,z2,K,phid,mm,b,g1,g2)=>{let o={u:z2/z1};g1=T.gearMats[g1];g2=T.gearMats[g2]
  o.sHp=min(g1?.sH??NaN,g2?.sH??NaN)/T.SH;o.sF1p=(g1?.sF??NaN)/T.SF;o.sF2p=(g2?.sF??NaN)/T.SF
  o.dmin=cbrt(2*K*t/phid*(o.u+1)/o.u*(671/Math.SQRT2/o.sHp)**2);o.d1=mm*z1;o.d2=mm*z2;o.a=(o.d1+o.d2)/2
  o.da1=o.d1+2*mm;o.da2=o.d2+2*mm;o.df1=o.d1-2.5*mm;o.df2=o.d2-2.5*mm
  o.sH=671*sqrt(K*t/(b*o.d1**2)*(o.u+1)/o.u);let s0=2*K*t/(b*mm**2*z1);o.sF1=s0*Y(z1);o.sF2=s0*Y(z2)
  o.Ya=lerp(T.YZ,T.YFa,z1);o.Yb=lerp(T.YZ,T.YSa,z1);o.Yc=lerp(T.YZ,T.YFa,z2);o.Yd=lerp(T.YZ,T.YSa,z2);return o}
 const A=r.A=stage(r.T1*1000,c.z1,c.z2,c.K,c.phid,c.m1,c.b2,c.mat1,c.mat2)
 r.n2=r.n1/A.u;r.P2=r.P1*.99*.97;r.T2=9550*r.P2/r.n2
 const B=r.B=stage(r.T2*1000,c.z3,c.z4,c.K2,c.phid2,c.m2,c.b4,c.mat3,c.mat4)
 r.n3=r.n2/B.u;r.P3=r.P2*.99*.97;r.T3=9550*r.P3/r.n3
 for(let [k,o] of [['1',A],['2',B]])for(let j of ['sHp','dmin','d1','d2','a','sH','sF1','sF2','da1','da2'])r[j+'_'+k]=o[j]
 r.a1=A.a;r.a2=B.a;r.a=A.a+B.a;r.u=A.u*B.u;r.vg1=PI*A.d1*r.n1/60000;r.vg=PI*B.d1*r.n2/60000
 // 轴
 r.dHmin=110*cbrt(r.P1/r.n1)*1.05;r.dMmin=110*cbrt(r.P2/r.n2)*1.05;r.dLmin=110*cbrt(r.P3/r.n3)*1.05
 r.bH=T.bearings.find(b=>b.id===c.brgH);r.bM=T.bearings.find(b=>b.id===c.brgM);r.bL=T.bearings.find(b=>b.id===c.brgL)
 r.cpH=T.couplings.find(b=>b.id===c.coupH);r.TcH=1.5*r.T1;r.LcH=T.hubL(c.dH1);r.LcM=T.hubL(m?.D??NaN)
 r.cp=T.couplings.find(b=>b.id===c.coup);r.Tca=1.5*r.T3;r.Lc=T.hubL(c.dL1)
 r.e23=B.a-A.da2/2-c.dL4/2 // 高速级大齿轮齿顶到低速轴表面
 // 箱体与布置
 r.delta0=.025*B.a+3;r.df0=.036*B.a+12
 let C=T.boltC[c.bs]||[NaN,NaN];r.C1=C[0];r.C2=C[1];r.Ls=c.delta+C[0]+C[1]+6
 let BH=r.bH?.B??NaN,BM=r.bM?.B??NaN,BL=r.bL?.B??NaN
 r.Lin=c.b1+c.D4+c.b3+2*c.D2
 r.LH=r.Lin+2*c.D3+BH;r.LM=r.Lin+2*c.D3+BM;r.LL=r.Lin+2*c.D3+BL
 r.oil2=c.oil-(B.da2-A.da2)/2
 // 支点到齿宽中点
 r.xH=c.D3+BH/2+c.D2+c.b1/2;r.xA=c.D3+BM/2+c.D2+c.b1/2;r.xB=c.D3+BM/2+c.D2+c.b3/2;r.xL=c.D3+BL/2+c.D2+c.b3/2
 // 受力
 r.Ft1=2000*r.T1/A.d1;r.Ft3=2000*r.T2/B.d1;r.Fr1=r.Ft1*TANA;r.Fr3=r.Ft3*TANA;r.Fn1=r.Ft1/COSA;r.Fn3=r.Ft3/COSA
 r.RH=r.Fn1*(r.LH-r.xH)/r.LH;r.RL=r.Fn3*(r.LL-r.xL)/r.LL
 // 中间轴：两圆周力同向，两径向力反向
 r.RBt=(r.Ft1*r.xA+r.Ft3*(r.LM-r.xB))/r.LM;r.RBr=abs(r.Fr3*(r.LM-r.xB)-r.Fr1*r.xA)/r.LM;r.RB=hypot(r.RBt,r.RBr)
 r.RAt=(r.Ft1*(r.LM-r.xA)+r.Ft3*r.xB)/r.LM;r.RAr=abs(r.Fr1*(r.LM-r.xA)-r.Fr3*r.xB)/r.LM;r.RA=hypot(r.RAt,r.RAr);r.RM=max(r.RA,r.RB)
 let life=(b,n,R)=>1e6/60/n*((b?.C??NaN)*1000/(1.2*R))**3
 r.LhH=life(r.bH,r.n1,r.RH);r.LhM=life(r.bM,r.n2,r.RM);r.LhL=life(r.bL,r.n3,r.RL)
 let se=(M,Tq,d)=>hypot(M,600*Tq)/(.1*d**3)
 r.MH=r.RH*r.xH;r.seH=se(r.MH,r.T1,c.dH4)
 r.MB=r.RB*r.xB;r.MA=r.RA*r.xA;r.seB=se(r.MB,r.T2,c.dM3);r.seA=se(r.MA,r.T2,c.dM2)
 r.ML=r.RL*r.xL;r.seL=se(r.ML,r.T3,c.dL4)
 let key=(id,L,d,Tq)=>{let k=T.keys.find(k=>k.id===id);return k?2*Tq*1000/(d*k.h/2*(L-k.b)):NaN}
 r.spI=key(c.kI,c.lI,c.dH1,r.T1);r.spM=key(c.kM,c.lM,c.dM2,r.T2);r.spG=key(c.kG,c.lG,c.dL4,r.T3);r.spC=key(c.kC,c.lC,c.dL1,r.T3)
 r.iReal=r.u;r.n2r=nm/r.iReal;r.vReal=PI*D*r.n2r/60000;r.ev=(r.vReal-v)/v
 return r
}

export const steps=[
 {n:1,name:'电动机与运动参数',lead:'由工作机所需功率和转速选择电动机，计算总传动比，并分配两级齿轮的传动比。'},
 {n:2,name:'高速级齿轮',lead:'高速级转速高、转矩小，齿轮尺寸较小。大齿轮直径不宜过大，以免与低速轴干涉。'},
 {n:3,name:'低速级齿轮',lead:'低速级转矩大，其中心距决定减速器的外形尺寸。'},
 {n:4,name:'轴、轴承与联轴器',lead:'依次确定三根轴的直径。高速轴与电动机轴用同一个联轴器连接，低速轴与高速级大齿轮之间应留有间隙。'},
 {n:5,name:'箱体与轴向布置',lead:'两对齿轮沿轴向错开布置，相对轴承不对称。两个大齿轮都应有足够的浸油深度。'},
 {n:6,name:'轴、轴承和键的校核',lead:'按实际支点距校核轴、轴承和键。中间轴同时受两对齿轮的作用力，是校核的重点。'}]
const mods=[...T.modules,...T.modules2].sort((a,b)=>a-b).map(v=>({v,t:v+(T.modules2.includes(v)?'　第二系列':'')}))
const mm=(...a)=>S(...a,'mm')
const lenK=mk(T.keyL),hk=k=>parseH(k)/2
// 两级齿轮的字段形式相同，只换脚标
const gearFields=(n,g)=>{const {zs,zl,K,ph,m,bs,bl,o,t,Tn,i,ms,ml}=g,G=r=>r[o],q=r=>f(r[t]*1000,0),p=n===2?'1':'2',c=(r,k)=>r.c[k],[a,b]=n===2?['1','2']:['3','4']
 return [S(ms,n,'小齿轮材料',mats,'小齿轮受载次数多，硬度应高 30～50 HBW'),S(ml,n,'大齿轮材料',mats,''),
 Q('sHp_'+p,n,'许用接触应力 [σ_{H}]','MPa','sHp_'+p,'[σ_{H}]=σ_{Hlim}/S_{H}，取两轮较小者，S_{H}=1.1',r=>`${f(G(r).sHp*1.1,0)}÷1.1`,.015,0),
 N(zs,n,`小齿轮齿数 z_{${a}}`,'','软齿面 20～40，不得小于 17'),N(zl,n,`大齿轮齿数 z_{${b}}`,'',n===2?'≈i_{1}z_{1}，与 z_{1} 互质为好':'≈z_{3}·i/(z_{2}/z_{1})，按高速级实际齿数比计算，以减小总传动比误差'),
 N(K,n,'载荷系数 K','','必须大于 0，轻微冲击建议 1.2～1.6'),N(ph,n,'齿宽系数 φ_{d}','','齿轮偏在一侧，软齿面取 0.6～1.2'),
 Q('dmin_'+p,n,`小轮最小分度圆直径`,'mm','dmin_'+p,`d_{${a}}≥³√[2KT_{${Tn}}/φ_{d}·(u+1)/u·(474.5/[σ_{H}])²]，T 用 N·mm`,r=>`³√[2×${c(r,K)}×${q(r)}÷${c(r,ph)}×${f(G(r).u+1,2)}÷${f(G(r).u,2)}×(474.5÷${f(G(r).sHp,0)})²]`,.02),
 mm(m,n,'模数 m',mods,`m≥d_{${a}min}/z_{${a}}，优先第一系列，不小于 2`),
 Q('d1_'+p,n,`小轮分度圆 d_{${a}}`,'mm','d1_'+p,`d_{${a}}=mz_{${a}}`,r=>`${c(r,m)}×${c(r,zs)}`,.002),Q('d2_'+p,n,`大轮分度圆 d_{${b}}`,'mm','d2_'+p,`d_{${b}}=mz_{${b}}`,r=>`${c(r,m)}×${c(r,zl)}`,.002),
 Q('a_'+p,n,`中心距 a_{${p}}`,'mm','a_'+p,`a=m(z_{${a}}+z_{${b}})/2`,r=>`${c(r,m)}×(${c(r,zs)}+${c(r,zl)})÷2`,.002),
 N(bl,n,`大齿轮宽 b_{${b}}`,'mm',`≈φ_{d}d_{${a}}，圆整`),N(bs,n,`小齿轮宽 b_{${a}}`,'mm',`比 b_{${b}} 宽 5～10`),
 Q('sH_'+p,n,'接触应力 σ_{H}','MPa','sH_'+p,`σ_{H}=671√[KT_{${Tn}}/(bd_{${a}}²)·(u+1)/u]，b 用大齿轮宽`,r=>`671×√[${c(r,K)}×${q(r)}÷(${c(r,bl)}×${f(G(r).d1)}²)×${f(G(r).u+1,2)}÷${f(G(r).u,2)}]`,.02,0),
 Q('sF1_'+p,n,`小轮齿根应力 σ_{F${a}}`,'MPa','sF1_'+p,`σ_{F}=2KT_{${Tn}}Y_{Fa}Y_{Sa}/(bm²z_{${a}})`,r=>`2×${c(r,K)}×${q(r)}×${f(G(r).Ya,2)}×${f(G(r).Yb,2)}÷(${c(r,bl)}×${c(r,m)}²×${c(r,zs)})`,.03),
 Q('sF2_'+p,n,`大轮齿根应力 σ_{F${b}}`,'MPa','sF2_'+p,`σ_{F${b}}=σ_{F${a}}·Y_{Fa${b}}Y_{Sa${b}}/(Y_{Fa${a}}Y_{Sa${a}})`,r=>`${f(G(r).sF1)}×${f(G(r).Yc,2)}×${f(G(r).Yd,2)}÷(${f(G(r).Ya,2)}×${f(G(r).Yb,2)})`,.03)]}
const keyRow=(k,l,sp,name,d,Tn,t,hub)=>[mm(k,6,name+'　截面',keyopt,'按该段直径查表'),mm(l,6,name+'　长度',lenK,hub),
 Q(sp,6,name+' σ_{p}','MPa',sp,`σ_{p}=2T/(dkl)，k=h/2，l=L−b，用 T_{${Tn}}`,r=>`2×${f(r[t]*1000,0)}÷(${r.c[d]}×${hk(r.c[k])}×${r.c[l]-parseInt(r.c[k])})`,.02)]
const dia=(lo,hi)=>mk(T.shaftD.filter(d=>d>=lo&&d<=hi))
export const fields=[
 Q('Pw',1,'滚筒所需功率 P_{w}','kW','Pw','P_{w}=Fv/1000',r=>`${r.task.F}×${r.task.v}÷1000`,.01,2),
 Q('nw',1,'滚筒转速 n_{w}','r/min','nw','n_{w}=60000v/(πD)',r=>`60000×${r.task.v}÷(π×${r.task.D})`,.01),
 Q('eta',1,'总效率 η','','eta','η=η_{联}²η_{轴承}³η_{齿轮}²η_{筒}，依次为 0.99、0.99、0.97、0.96',()=>'0.99²×0.99³×0.97²×0.96',.006,3),
 Q('Pd',1,'电动机所需功率 P_{d}','kW','Pd','P_{d}=P_{w}/η',r=>`${f(r.Pw,2)}÷${f(r.eta,3)}`,.015,2),
 S('motor',1,'电动机型号',T.motors.map(m=>({v:m.id,t:`${m.id}　${m.P} kW　${m.n} r/min　轴 ⌀${m.D}`})),'额定功率不小于 P_{d}。记下轴径 D，第 4 步选联轴器要用'),
 Q('itot',1,'总传动比 i','','itot','i=n_{电}/n_{w}',r=>`${f(r.motor?.n,0)}÷${f(r.nw)}`,.01,2),
 N('i1',1,'高速级传动比 i_{1}','','一般 i_{1}=(1.1～1.5)i_{2}，常取 i_{1}≈√(1.3i)，使两个大齿轮直径接近'),
 Q('i2',1,'低速级传动比 i_{2}','','i2','i_{2}=i/i_{1}',r=>`${f(r.itot,2)}÷${f(r.c.i1,2)}`,.01,2),
 Q('T1',1,'Ⅰ 轴转矩 T_{Ⅰ}','N·m','T1','T=9550P/n，P_{Ⅰ}=0.99P_{d}，n_{Ⅰ}=n_{电}',r=>`9550×${f(r.P1,2)}÷${f(r.n1,0)}`,.02),
 ...gearFields(2,{zs:'z1',zl:'z2',K:'K',ph:'phid',m:'m1',bs:'b1',bl:'b2',o:'A',t:'T1',Tn:'Ⅰ',ms:'mat1',ml:'mat2'}),
 Q('n2',2,'Ⅱ 轴转速 n_{Ⅱ}','r/min','n2','n_{Ⅱ}=n_{Ⅰ}z_{1}/z_{2}',r=>`${f(r.n1,0)}×${r.c.z1}÷${r.c.z2}`,.01),
 Q('T2',2,'Ⅱ 轴转矩 T_{Ⅱ}','N·m','T2','T_{Ⅱ}=9550P_{Ⅱ}/n_{Ⅱ}，P_{Ⅱ}=0.99×0.97P_{Ⅰ}',r=>`9550×${f(r.P2,2)}÷${f(r.n2)}`,.02),
 ...gearFields(3,{zs:'z3',zl:'z4',K:'K2',ph:'phid2',m:'m2',bs:'b3',bl:'b4',o:'B',t:'T2',Tn:'Ⅱ',ms:'mat3',ml:'mat4'}),
 Q('n3',3,'Ⅲ 轴转速 n_{Ⅲ}','r/min','n3','n_{Ⅲ}=n_{Ⅱ}z_{3}/z_{4}',r=>`${f(r.n2)}×${r.c.z3}÷${r.c.z4}`,.01),
 Q('T3',3,'Ⅲ 轴转矩 T_{Ⅲ}','N·m','T3','T_{Ⅲ}=9550P_{Ⅲ}/n_{Ⅲ}，P_{Ⅲ}=0.99×0.97P_{Ⅱ}',r=>`9550×${f(r.P3,2)}÷${f(r.n3)}`,.02),

 Q('dHmin',4,'高速轴最小直径','mm','dHmin','d≥110·³√(P_{Ⅰ}/n_{Ⅰ})，有键槽再加大 5%',r=>`110×³√(${f(r.P1,2)}÷${f(r.n1,0)})×1.05`,.02),
 S('coupH',4,'高速轴联轴器',T.couplings.map(c=>({v:c.id,t:`${c.id}　${c.Tn} N·m　孔 ${c.d0}～${c.d1}`})),'两个半联轴器分别装电动机轴和高速轴，两个轴径都要在其孔径范围内'),
 mm('dH1',4,'高速轴　联轴器段',dia(16,45),'不小于最小直径，也不小于联轴器的最小孔径。常取电动机轴径的 0.8～1 倍'),
 mm('dH2',4,'高速轴　密封段',dia(18,52),'联轴器由此轴肩定位'),
 mm('dH3',4,'高速轴　轴承段',mk([20,25,30,35,40,45,50]),'等于轴承内径'),
 mm('dH4',4,'高速轴　中间段',dia(22,64),'大于轴承段，用于挡油环定位，且小于小齿轮齿根圆直径'),
 S('brgH',4,'高速轴轴承',brg,'转速最高，受力最小'),
 Q('dMmin',4,'中间轴最小直径','mm','dMmin','d≥110·³√(P_{Ⅱ}/n_{Ⅱ})，再加大 5%',r=>`110×³√(${f(r.P2,2)}÷${f(r.n2)})×1.05`,.02),
 mm('dM1',4,'中间轴　轴承段',mk([20,25,30,35,40,45,50]),'中间轴直径最小的轴段，不小于最小直径'),
 mm('dM2',4,'中间轴　齿轮段',dia(22,64),'略大于轴承段，大齿轮由该端装入'),
 mm('dM3',4,'中间轴　轴环',dia(25,75),'用于大齿轮轴向定位，应小于 z_{3} 的齿根圆直径'),
 S('brgM',4,'中间轴轴承',brg,'受两对齿轮的作用力，通常寿命较短'),
 Q('dLmin',4,'低速轴最小直径','mm','dLmin','d≥110·³√(P_{Ⅲ}/n_{Ⅲ})，有键槽再加大 5%',r=>`110×³√(${f(r.P3,2)}÷${f(r.n3)})×1.05`,.02),
 Q('Tca',4,'低速轴联轴器计算转矩','N·m','Tca','T_{ca}=K_{A}T_{Ⅲ}，K_{A}=1.5',r=>`1.5×${f(r.T3)}`,.02,0),
 S('coup',4,'低速轴联轴器',T.couplings.map(c=>({v:c.id,t:`${c.id}　${c.Tn} N·m　孔 ${c.d0}～${c.d1}`})),'转矩、转速、孔径三项都要满足'),
 mm('dL1',4,'低速轴　联轴器段',dia(24,60),'同时在联轴器孔径范围内'),mm('dL2',4,'低速轴　密封段',dia(28,65),'联轴器由此轴肩定位'),
 mm('dL3',4,'低速轴　轴承段',mk([30,35,40,45,50,55]),'等于轴承内径'),mm('dL4',4,'低速轴　齿轮段',dia(32,70),'略大于轴承段，方便装入。轴的中部也是这个直径'),
 mm('dL5',4,'低速轴　轴环',mk(T.shaftD.filter(d=>d>=38)),'高出齿轮段 0.07～0.1d'),S('brgL',4,'低速轴轴承',brg,''),
 Q('e23',4,'高速级大齿轮到低速轴的间隙 e','mm','e23','e=a_{2}−d_{a2}/2−d_{齿轮段}/2，d_{a2}=m(z_{2}+2)，应不小于 5',r=>`${f(r.B.a,2)}−${f(r.A.da2)}÷2−${r.c.dL4}÷2`,.02),

 Q('delta0',5,'壁厚计算值','mm','delta0','二级减速器 δ=0.025a_{2}+3',r=>`0.025×${f(r.B.a,2)}+3`,.02),
 mm('delta',5,'取用壁厚 δ',mk([6,8,10,12]),'不小于 8'),
 Q('df0',5,'地脚螺栓直径计算值','mm','df0','d_{f}=0.036a_{2}+12',r=>`0.036×${f(r.B.a,2)}+12`,.02),
 S('bf',5,'地脚螺栓',[16,20,24].map(v=>({v,t:'M'+v})),'向上取标准值'),
 S('bs',5,'轴承旁连接螺栓',[10,12,16,20].map(v=>({v,t:`M${v}　C₁+C₂=${T.boltC[v][0]+T.boltC[v][1]}`})),'约 0.75d_{f}'),
 S('be',5,'箱缘连接螺栓',[8,10,12,16].map(v=>({v,t:'M'+v})),'约 0.5～0.6d_{f}'),
 N('D1',5,'大齿轮齿顶到内壁 Δ_{1}','mm','≥1.2δ，且不小于 10'),N('D2',5,'小齿轮端面到内壁 Δ_{2}','mm',endGapNote),
 N('D3',5,'轴承内端面到内壁 Δ_{3}','mm','脂润滑 8～12（需装挡油环），油润滑 3～5'),N('D4',5,'两级小齿轮端面间距 Δ_{4}','mm','8～15，保证两级齿轮端面之间有足够间隙'),
 N('Db',5,'大齿轮齿顶到箱底','mm','30～50，避免搅起沉渣'),
 N('oil',5,'低速级大齿轮浸油深度','mm','不小于 10，不超过齿顶圆半径的 1/3'),
 Q('oil2',5,'高速级大齿轮浸油深度','mm','oil2','=低速级浸油深度−(d_{a4}−d_{a2})/2，应不小于 10',r=>`${r.c.oil}−(${f(r.B.da2)}−${f(r.A.da2)})÷2`,.02),
 Q('Ls',5,'轴承座长度 L_{座}','mm','Ls','L_{座}=δ+C_{1}+C_{2}+6（C 由轴承旁螺栓定）',r=>`${r.c.delta}+${r.C1}+${r.C2}+6`,.005,0),
 Q('Lin',5,'箱体内宽','mm','Lin','=b_{1}+Δ_{4}+b_{3}+2Δ_{2}',r=>`${r.c.b1}+${r.c.D4}+${r.c.b3}+2×${r.c.D2}`,.005,0),
 Q('LM',5,'中间轴支点距 L_{Ⅱ}','mm','LM','L=内宽+2Δ_{3}+B（B 为轴承宽）',r=>`${f(r.Lin,0)}+2×${r.c.D3}+${r.bM?.B}`,.01,0),
 Q('xA',5,'z_{2} 中点到近端支点 l_{A}','mm','xA','l_{A}=B/2+Δ_{3}+Δ_{2}+b_{1}/2',r=>`${(r.bM?.B||0)/2}+${r.c.D3}+${r.c.D2}+${r.c.b1/2}`,.01),
 Q('xB',5,'z_{3} 中点到近端支点 l_{B}','mm','xB','l_{B}=B/2+Δ_{3}+Δ_{2}+b_{3}/2',r=>`${(r.bM?.B||0)/2}+${r.c.D3}+${r.c.D2}+${r.c.b3/2}`,.01),

 Q('Ft1',6,'高速级圆周力 F_{t1}','N','Ft1','F_{t1}=2T_{Ⅰ}/d_{1}',r=>`2×${f(r.T1*1000,0)}÷${f(r.A.d1)}`,.02,0),
 Q('Ft3',6,'低速级圆周力 F_{t3}','N','Ft3','F_{t3}=2T_{Ⅱ}/d_{3}',r=>`2×${f(r.T2*1000,0)}÷${f(r.B.d1)}`,.02,0),
 Q('RBt',6,'中间轴 z_{3} 侧支反力　切向','N','RBt','两圆周力同向。R_{Bt}=[F_{t1}l_{A}+F_{t3}(L−l_{B})]/L',r=>`[${f(r.Ft1,0)}×${f(r.xA)}+${f(r.Ft3,0)}×(${f(r.LM,0)}−${f(r.xB)})]÷${f(r.LM,0)}`,.02,0),
 Q('RBr',6,'中间轴 z_{3} 侧支反力　径向','N','RBr','两径向力反向。R_{Br}=tan20°·[F_{t3}(L−l_{B})−F_{t1}l_{A}]/L',r=>`0.364×[${f(r.Ft3,0)}×(${f(r.LM,0)}−${f(r.xB)})−${f(r.Ft1,0)}×${f(r.xA)}]÷${f(r.LM,0)}`,.03,0),
 Q('RB',6,'中间轴 z_{3} 侧支反力　合成','N','RB','R_{B}=√(R_{Bt}²+R_{Br}²)',r=>`√(${f(r.RBt,0)}²+${f(r.RBr,0)}²)`,.02,0),
 Q('LhM',6,'中间轴轴承寿命','h','LhM','L_{h}=10⁶/(60n_{Ⅱ})·(C/P)³，P=1.2R，R 取两端较大者',r=>`10⁶÷(60×${f(r.n2)})×(${(r.bM?.C||0)*1000}÷${f(1.2*r.RM,0)})³`,.09,0),
 Q('seB',6,'中间轴 z_{3} 处 σ_{e}','MPa','seB','σ_{e}=√[(R_{B}l_{B})²+(0.6T_{Ⅱ})²]/(0.1d³)，d 取轴环直径',r=>`√[${f(r.MB,0)}²+${f(600*r.T2,0)}²]÷(0.1×${r.c.dM3}³)`,.04),
 Q('seL',6,'低速轴齿轮处 σ_{e}','MPa','seL','M=F_{n}l(L_{Ⅲ}−l)/L_{Ⅲ}，F_{n}=F_{t3}/cos20°，l=B/2+Δ_{3}+Δ_{2}+b_{3}/2，L_{Ⅲ}=内宽+2Δ_{3}+B，d 为齿轮段',r=>`√[${f(r.ML,0)}²+${f(600*r.T3,0)}²]÷(0.1×${r.c.dL4}³)`,.04),
 ...keyRow('kI','lI','spI','高速轴联轴器键','dH1','Ⅰ','T1','比半联轴器毂长（J 型）短 5～10'),
 ...keyRow('kM','lM','spM','高速级大齿轮键','dM2','Ⅱ','T2','比 b_{2} 短 5～10'),
 ...keyRow('kG','lG','spG','低速级大齿轮键','dL4','Ⅲ','T3','比 b_{4} 短 5～10'),
 ...keyRow('kC','lC','spC','低速轴联轴器键','dL1','Ⅲ','T3','比半联轴器毂长（J 型）短 5～10')]
export const fieldOf=Object.fromEntries(fields.map(x=>[x.id,x]))
export const defaults={K:'1.4',phid:'1',K2:'1.4',phid2:'1'}

export function checks(r){
 const c=r.c,{A,B}=r,o=[...r.inputChecks],has=(...a)=>a.every(x=>typeof x==='string'?x:Number.isFinite(x))
 const add=(step,lv,bad,name,msg,x={})=>o.push({step,lv,bad,name,msg,...x})
 const lim=(step,name,val,limit,unit,sf,part,fix,dec=0)=>add(step,'warn',!(val<=limit),name,fix,{val:f(val,dec)+unit,limit:'≤ '+f(limit,dec)+unit,sf,part})
 // 1
 if(r.motor){add(1,'warn',r.motor.P<r.Pd,'电动机功率','额定功率小于所需功率，会长期过载发热。应选用额定功率较大的电动机。',{val:f(r.Pd,2)+' kW',limit:'≤ '+r.motor.P+' kW',sf:r.motor.P/r.Pd,part:'motor'})
  if(r.motor.P>1.8*r.Pd)add(1,'tip',1,'电动机偏大','额定功率超过所需功率 1.8 倍，长期轻载，效率和功率因数都低。')}
 if(has(r.itot)&&(r.itot<8||r.itot>40))add(1,'tip',1,'总传动比',`二级圆柱齿轮减速器常用 8～40，现在是 ${f(r.itot,1)}。${r.itot<8?'传动比较小时，宜采用一级减速器或带传动。':''}`)
 if(has(c.i1,r.i2)){let k=c.i1/r.i2;if(c.i1<=1||r.i2<=1)add(1,'hard',1,'传动比分配','两级传动比都应大于 1。');else if(k<1||k>1.6)add(1,'tip',1,'传动比分配',k<1?'高速级传动比小于低速级，低速级尺寸过大，高速级大齿轮不易浸油。':'高速级传动比过大，高速级大齿轮易与低速轴干涉。')
  if(c.i1>6||r.i2>6)add(1,'tip',1,'单级传动比','直齿圆柱齿轮单级一般不超过 5～6。')}
 // 2、3
 for(let [n,g,zs,zl,ms,ml,ph,m,bs,bl,nm,ps,pl,[p,q]] of [[2,A,c.z1,c.z2,c.mat1,c.mat2,c.phid,c.m1,c.b1,c.b2,'高速级','pinion','gear2',['z₁','z₂']],[3,B,c.z3,c.z4,c.mat3,c.mat4,c.phid2,c.m2,c.b3,c.b4,'低速级','shaftM','gear4',['z₃','z₄']]]){
  if(has(zs,zl)){if(zs%1||zl%1||zs<10||zl<=zs||zl>200)add(n,'hard',1,nm+'齿数',`齿数应为整数，${q} 大于 ${p} 且不超过 200，${p} 至少 10。`)
   else if(zs<17)add(n,'warn',1,nm+'根切',`${p}<17，标准直齿圆柱齿轮会发生根切，齿根强度降低。`,{val:p+'='+zs,limit:'≥ 17',part:ps})
   if(gcd(zs,zl)>1)add(n,'tip',1,'齿数互质',`两轮有公因数 ${gcd(zs,zl)}，同一对轮齿会反复啮合，磨损不均匀。`)}
  if(has(ms,ml)&&T.gearMats[ms].hb<T.gearMats[ml].hb+30)add(n,'tip',1,'齿面硬度','小齿轮应比大齿轮高 30～50 HBW。')
  if(has(ph)&&(ph<.5||ph>1.2))add(n,'tip',1,'齿宽系数','齿轮相对轴承不对称布置，软齿面取 0.6～1.2。')
  if(has(m)&&m<2)add(n,'tip',1,'模数偏小','传递动力的齿轮一般 m≥2。')
  if(has(bs,bl)){if(bl<15||bs>200)add(n,'hard',1,nm+'齿宽','齿宽超出可用范围 15～200 mm。');if(bs<bl)add(n,'warn',1,nm+'小轮齿宽','小齿轮齿宽应大于大齿轮，以保证全齿宽啮合。',{part:ps,val:bs+' mm',limit:'≥ '+(bl+5)+' mm'});else if(bs-bl<5||bs-bl>10)add(n,'tip',1,'两轮齿宽差','一般取 5～10 mm。')}
  if(has(g.sH,g.sHp))lim(n,nm+'接触强度',g.sH,g.sHp,' MPa',(g.sHp/g.sH)**2,pl,'齿面可能发生点蚀。应增大分度圆直径或中心距，也可提高齿面硬度。')
  if(has(g.sF1,g.sF1p))lim(n,nm+'小齿轮弯曲强度',g.sF1,g.sF1p,' MPa',g.sF1p/g.sF1,ps,'轮齿可能发生疲劳折断。应增大模数。')
  if(has(g.sF2,g.sF2p))lim(n,nm+'大齿轮弯曲强度',g.sF2,g.sF2p,' MPa',g.sF2p/g.sF2,pl,'轮齿可能发生疲劳折断。应增大模数。')}
 if(has(r.i2,B.u,A.u)&&abs(r.ev)>.03&&abs(r.ev)<=.05+1e-10)add(3,'tip',1,'实际传动比',`实际总传动比 ${f(r.u,2)}，与要求的 ${f(r.itot,2)} 相差超过 3%。可通过调整 z₄ 修正。`)
 // 4
 const up=(ids,name)=>{let v=ids.map(i=>c[i]);if(has(...v)&&v.some((x,i)=>i&&x<=v[i-1]))add(4,'hard',1,name,'轴径应由轴端向内依次增大，否则零件无法装入或没有轴肩定位。')}
 up(['dH1','dH2','dH3','dH4'],'高速轴各段直径');up(['dM1','dM2','dM3'],'中间轴各段直径');up(['dL1','dL2','dL3','dL4','dL5'],'低速轴各段直径')
 for(let [d,mn,n,p] of [[c.dH1,r.dHmin,'高速轴最小直径','pinion'],[c.dM1,r.dMmin,'中间轴最小直径','shaftM'],[c.dL1,r.dLmin,'低速轴最小直径','shaftL']])checkShaftSize(add,d,mn,n,p)
 for(let [b,d,n] of [[r.bH,c.dH3,'高速轴'],[r.bM,c.dM1,'中间轴'],[r.bL,c.dL3,'低速轴']])if(b&&has(d)&&b.d!==d)add(4,'hard',1,n+'轴承内径',`${b.id} 内径 ${b.d} mm，轴承段直径为 ${d} mm，尺寸不符。`)
 for(let [a,b,n,t] of [['dH1','dH2','高速轴联轴器','联轴器'],['dM2','dM3','中间轴齿轮','齿轮'],['dL1','dL2','低速轴联轴器','联轴器'],['dL4','dL5','低速轴齿轮','齿轮']])if(has(c[a],c[b])&&c[b]>c[a]&&(c[b]-c[a])/2<.06*c[a])add(4,'tip',1,n+'轴肩',`轴肩高度仅 ${(c[b]-c[a])/2} mm，用于${t}定位，宜取 0.07～0.1d。`)
 for(let [d,g,n,p] of [[c.dH4,A,'高速轴中间段','pinion'],[c.dM3,B,'中间轴轴环','shaftM']])if(has(d,g.df1)&&d>g.df1)add(4,d>g.d1?'hard':'warn',1,n+'与小齿轮',`⌀${d} 大于小齿轮齿根圆 ⌀${f(g.df1)}，滚齿时刀具会与轴干涉。应减小该轴段直径，或增大小齿轮。`,{part:p,val:'⌀'+d,limit:'≤ ⌀'+f(g.df1)})
 for(let [b,d,n] of [[r.bH,c.dH4,'高速轴中间段'],[r.bM,c.dM3,'中间轴轴环'],[r.bL,c.dL5,'低速轴轴环']])if(b&&has(d)&&d>=b.D-4)add(4,'hard',1,n+'过大',`⌀${d} 接近轴承外径 ⌀${b.D}，挡油环无法安装。`)
 if(r.cpH&&r.motor){let q=r.motor.D;if(q<r.cpH.d0||q>r.cpH.d1)add(4,'hard',1,'高速轴联轴器与电动机轴',`${r.cpH.id} 的孔径是 ${r.cpH.d0}～${r.cpH.d1} mm，与电动机轴径 ⌀${q} 不符。`)}
 for(let [k,d,n] of [[r.cpH,c.dH1,'高速轴联轴器孔径'],[r.cp,c.dL1,'低速轴联轴器孔径']])if(k&&has(d)&&(d<k.d0||d>k.d1))add(4,'hard',1,n,`${k.id} 的孔径是 ${k.d0}～${k.d1} mm，与轴径 ⌀${d} 不符。${k===r.cpH&&d<k.d0?'应将轴端直径增大到孔径范围内。':''}`)
 if(r.cpH&&has(r.TcH))lim(4,'高速轴联轴器转矩',r.TcH,r.cpH.Tn,' N·m',r.cpH.Tn/r.TcH,'couplingH','公称转矩不足。应选用较大型号。')
 if(r.cp&&has(r.Tca))lim(4,'低速轴联轴器转矩',r.Tca,r.cp.Tn,' N·m',r.cp.Tn/r.Tca,'coupling','公称转矩不足，柱销可能被剪断或压溃。应选用较大型号。')
 if(has(r.e23)){if(r.e23<1)add(4,'hard',1,'高速级大齿轮与低速轴干涉',`大齿轮齿顶与低速轴表面的间隙为 ${f(r.e23)} mm，应不小于 5 mm。应减小 i₁，或增大低速级中心距。`,{draw:['gear2','shaftL']})
  else add(4,'warn',r.e23<5,'大齿轮与低速轴间隙','间隙过小，受制造误差和轴的变形影响可能发生碰撞。应减小 i₁，或增大低速级中心距。',{val:f(r.e23)+' mm',limit:'≥ 5 mm',part:'gear2'})}
 // 5
 if(has(c.delta))add(5,'warn',c.delta<max(8,r.delta0),'箱体壁厚','铸件壁厚过小，不易铸造，刚度也不足。',{val:c.delta+' mm',limit:'≥ '+f(max(8,r.delta0))+' mm',part:'base'})
 if(has(c.bf)&&c.bf<r.df0)add(5,'warn',1,'地脚螺栓','小于计算值，连接强度不足。',{val:'M'+c.bf,limit:'≥ '+f(r.df0)+' mm',part:'base'})
 if(has(c.bf,c.bs,c.be)&&!(c.bf>=c.bs&&c.bs>=c.be))add(5,'tip',1,'螺栓大小次序','一般地脚＞轴承旁＞箱缘。')
 if(has(c.D1,c.delta)){if(c.D1<3||c.D1>60)add(5,'hard',1,'Δ₁','取值 3～60 mm。');else if(c.D1<max(10,1.2*c.delta)-.01)add(5,'warn',1,'齿顶间隙 Δ₁','大齿轮齿顶圆到箱体内壁的距离过小，受铸造误差影响可能与箱体碰撞。',{val:c.D1+' mm',limit:'≥ '+f(max(10,1.2*c.delta))+' mm',part:'gear4'})}
 checkEndGap(add,c.D2)
 if(has(c.D3)){if(c.D3<2||c.D3>25)add(5,'hard',1,'Δ₃','取值 2～25 mm。')
  else if(has(r.vg1)&&max(r.vg1,r.vg)<2&&c.D3<8)add(5,'warn',1,'轴承润滑',`齿轮圆周速度只有 ${f(r.vg1,2)} m/s，飞溅润滑不足，轴承应采用脂润滑并加挡油环，Δ₃ 需 8～12。`,{val:c.D3+' mm',limit:'≥ 8 mm',part:'bearingH'})}
 if(has(c.D4)){let gap=min(c.D4+(c.b1-c.b2)/2,c.D4+(c.b3-c.b4)/2);if(c.D4<2||c.D4>60||gap<4)add(5,'hard',1,'Δ₄','两级齿轮之间的空间不足。应取 2～60 mm，并使小齿轮宽于大齿轮。');else if(c.D4<8)add(5,'warn',1,'两级齿轮间距 Δ₄','两级齿轮间距过小，轴向窜动时端面可能碰撞。',{val:c.D4+' mm',limit:'≥ 8 mm',part:'gear2'});else if(c.D4>20)add(5,'tip',1,'Δ₄ 偏大','箱体宽度和支点距增大，材料用量增加。')}
 if(has(c.D2,c.D3)&&c.D2+c.D3-6<4)add(5,'hard',1,'挡油环安装空间','轴肩到轴承内端面不足 4 mm。应增大 Δ₂ 或 Δ₃。')
 if(has(c.Db)){if(c.Db<5||c.Db>150)add(5,'hard',1,'齿顶到箱底','取值 5～150 mm。');else if(c.Db<30)add(5,'warn',1,'油池深度','齿顶到箱底的距离过小，会搅起沉渣。',{val:c.Db+' mm',limit:'≥ 30 mm',part:'base'})}
 if(has(c.oil,r.oil2)){
  add(5,'warn',c.oil<10,'低速级浸油深度','齿轮浸油不足，齿面得不到润滑。',{val:c.oil+' mm',limit:'≥ 10 mm',part:'gear4'})
  add(5,'warn',r.oil2<9.99,'高速级浸油深度',r.oil2<=0?'高速级大齿轮未浸入油中。应提高油面，或重新分配传动比使两个大齿轮直径接近，否则需加装带油轮。':'高速级大齿轮浸油不足。应提高油面，或重新分配传动比使两个大齿轮直径接近。',{val:f(r.oil2)+' mm',limit:'≥ 10 mm',part:'gear2'})
  for(let [d,g,n,p] of [[c.oil,B,'低速级浸油过深','gear4'],[r.oil2,A,'高速级浸油过深','gear2']])if(d>g.da2/6)add(5,'warn',1,n,'搅油损失大、油温高。可重新分配传动比，使两个大齿轮的浸油深度接近。',{val:f(d)+' mm',limit:'≤ '+f(g.da2/6,0)+' mm',part:p})
  let D=max(r.bH?.D||0,r.bM?.D||0,r.bL?.D||0);if(D&&c.oil>B.da2/2-D/2)add(5,'hard',1,'油面过高','油面高于轴承座孔下缘。')}
 let bs=[r.bH,r.bM,r.bL]
 if(bs.every(Boolean)&&has(c.D3,r.Ls)&&r.Ls<c.D3+max(...bs.map(b=>b.B))+5)add(5,'hard',1,'轴承座长度不足','装入轴承后，轴承盖止口长度不足。应增大轴承旁螺栓直径或减小 Δ₃。')
 for(let [p,q,a,n] of [[r.bH,r.bM,r.a1,'高、中两轴'],[r.bM,r.bL,r.a2,'中、低两轴']])if(p&&q&&has(a)){let g=a-capD(p.D)/2-capD(q.D)/2;if(g<2)add(5,'hard',1,n+'轴承盖干涉',`中心距 ${f(a)} mm，两轴承盖外径之和的一半为 ${f(a-g)} mm，发生干涉。应增大中心距，或选用外径较小的轴承。`)
  else{let e=a-(p.D+q.D)/2,h=c.bs+1.5;if(has(c.bs)&&e<h+16)add(5,'hard',1,n+'座孔间距',`两轴承座孔之间仅 ${f(e)} mm，无法布置 M${c.bs} 螺栓。`)}}
 // 6
 if(has(r.seH))lim(6,'高速轴弯扭合成',r.seH,lb(c.mat1),' MPa',lb(c.mat1)/r.seH,'pinion','应增大中间段直径，必要时增大小齿轮。',1)
 if(has(r.seB))lim(6,'中间轴弯扭合成　z₃ 处',r.seB,lb(c.mat3),' MPa',lb(c.mat3)/r.seB,'shaftM','应增大轴环直径，或减小支点距。',1)
 if(has(r.seA))lim(6,'中间轴弯扭合成　z₂ 处',r.seA,lb(c.mat3),' MPa',lb(c.mat3)/r.seA,'shaftM','应增大齿轮段直径。',1)
 if(has(r.seL))lim(6,'低速轴弯扭合成',r.seL,60,' MPa',60/r.seL,'shaftL','应增大齿轮段直径。',1)
 for(let [k,b,n,p] of [['LhH',r.bH,'高速轴轴承寿命','bearingH'],['LhM',r.bM,'中间轴轴承寿命','bearingM'],['LhL',r.bL,'低速轴轴承寿命','bearingL']])if(b&&has(r[k]))add(6,'warn',r[k]<r.life,n,`达不到 ${r.life} h。应选用中系列（63 系列）轴承，或增大轴承段直径。`,{val:f(r[k],0)+' h',limit:'≥ '+r.life+' h',sf:cbrt(r[k]/r.life),part:p})
 for(let [k,l,d,hub,n,sp,p] of [['kI','lI',c.dH1,r.LcH,'高速轴联轴器键','spI','couplingH'],['kM','lM',c.dM2,c.b2,'高速级大齿轮键','spM','key2'],['kG','lG',c.dL4,c.b4,'低速级大齿轮键','spG','key4'],['kC','lC',c.dL1,r.Lc,'低速轴联轴器键','spC','coupling']]){
  if(has(c[k],d)){let K=T.keyFor(d);if(K&&K.id!==c[k])add(6,'hard',1,n+'截面',`⌀${d} 的轴应配 ${K.id} 的键，所选截面尺寸不符。`)}
  if(has(c[l],hub)){if(c[l]>hub-2)add(6,'hard',1,n+'长度',`轮毂只有 ${hub} mm，${c[l]} mm 的键伸出轮毂，影响轴向定位。`);else if(hub-c[l]>22)add(6,'tip',1,n+'长度','键长明显小于轮毂宽度，工作长度不足。')}
  if(has(c[k],c[l])&&c[l]<=parseInt(c[k])+4)add(6,'hard',1,n+'长度','键长过小，没有足够的工作长度。')
  else if(has(r[sp]))lim(6,n+'挤压强度',r[sp],120,' MPa',120/r[sp],p,'应增大键长或轮毂宽度，仍不满足时采用两个键。',1)}
 if(has(r.ev))add(6,'warn',abs(r.ev)>.05+1e-10,'输送带速度','按实际传动比计算的带速误差超过允许值。应调整 z₄。',{val:(r.ev>0?'+':'')+f(r.ev*100,1)+'%',limit:'±5%',part:'drum'})
 return o
}
export const fixStep=x=>/轴承寿命|弯扭/.test(x.name)?4:x.name==='输送带速度'?3:x.name==='大齿轮与低速轴间隙'?3:x.step
export const stepFields=n=>fields.filter(x=>x.step===n)
export function stepState(n,task,raw){
 const r=derive(task,raw),fs=stepFields(n),filled=fs.every(x=>raw[x.id]!==undefined&&raw[x.id]!==''),right=fs.every(x=>x.kind!=='calc'||calcOK(x,r,raw))
 const hard=checks(r).filter(x=>x.step===n&&x.lv==='hard'&&x.bad)
 return {filled,right,hard,done:filled&&right&&!hard.length}}

// 参考方案：在传动比分配和低速级小轮齿数上做小范围搜索，取第一组全部满足的
const memo=new Map()
export function reference(task){
 let k=JSON.stringify(task);if(memo.has(k))return {...memo.get(k)}
 let best,bs=1e9;out:for(let z3=25;z3<=37;z3+=2)for(let kk of [1.35,1.25,1.15,1.05]){let c=plan(task,kk,z3),ck=checks(derive(task,c)).filter(x=>x.bad),s=ck.reduce((a,x)=>a+(x.lv==='hard'?100:x.lv==='warn'?10:.1),0);if(s<bs-1e-9){bs=s;best=c}if(s<1)break out}
 let r=derive(task,best);for(let x of fields)if(x.kind==='calc')best[x.id]=f(r[x.key],x.dec)
 memo.set(k,best);return {...best}}
function plan(task,kk,z3){
 const c={...defaults},put=o=>Object.assign(c,Object.fromEntries(Object.entries(o).map(([k,v])=>[k,String(v)]))),R=()=>derive(task,c)
 let r=R();const ge=(l,t)=>l.find(x=>x>=t-1e-9)??l.at(-1),co=(a,b)=>{while(gcd(a,b)>1)b++;return b}
 let mo=T.motors.filter(m=>m.id.endsWith('-4')).find(m=>m.P>=r.Pd)||T.motors[6]
 put({motor:mo.id});r=R();put({i1:f(sqrt(kk*r.itot),1)});put({mat1:'40Cr调质',mat2:'45调质',mat3:'40Cr调质',mat4:'45调质',z1:25,z2:co(25,round(25*+c.i1))});r=R()
 const ms=[2,2.5,3,4,5];put({m1:ge(ms,r.A.dmin/25)});let b2=ceil(+c.m1*25/2)*2;put({b2,b1:b2+6});r=R()
 put({z3,z4:co(z3,round(z3*r.itot/r.A.u))});r=R();put({m2:ge(ms,r.B.dmin/z3)});let b4=ceil(+c.m2*z3/2)*2;if(+c.m2*z3>1.25*r.B.dmin)b4=ceil(b4*.8/2)*2;put({b4,b3:b4+6});r=R()
 const bd=x=>ge([25,30,35,40,45,50,55],x+1),sd=T.shaftD
 let cH=T.couplings.find(k=>k.Tn>=r.TcH&&k.d0<=mo.D&&k.d1>=mo.D)||T.couplings[1],h1=ge([20,22,24,25,28,30,32,35,38,40],max(r.dHmin,cH.d0,.8*mo.D)),h2=ge(sd,h1*1.13);put({coupH:cH.id,dH1:h1,dH2:h2,dH3:bd(h2)})
 put({dH4:sd.filter(x=>x<=min(+c.dH3+7,max(r.A.df1,+c.dH3+2))).pop(),brgH:T.bearings.find(b=>b.d===+c.dH3).id})
 let l1=ge([28,30,32,35,38,40,42,45,48],r.dLmin),l2=ge(sd,l1*1.15);put({dL1:l1,dL2:l2,dL3:bd(l2)});put({dL4:ge(sd,+c.dL3+3)});put({dL5:ge(sd,+c.dL4*1.15),brgL:T.bearings.find(b=>b.d===+c.dL3).id});r=R()
 put({coup:(T.couplings.find(k=>k.Tn>=r.Tca&&k.d0<=l1&&k.d1>=l1)||T.couplings[3]).id})
 for(let d of [25,30,35,40,45].filter(d=>d>=r.dMmin)){let g=ge(sd,d+3);put({dM1:d,dM2:g,dM3:ge(sd,g*1.14)});let ok=0
  for(let b of T.bearings.filter(b=>b.d===d)){put({brgM:b.id,delta:8,bf:20,bs:16,be:12,D1:12,D2:12,D3:10,D4:10,Db:40,oil:20});r=R();if(r.LhM>=r.life&&r.seA<65&&r.seB<65){ok=1;break}}if(ok)break}
 put({delta:ge([8,10,12],r.delta0),bf:ge([16,20,24],r.df0)});put({bs:+c.bf>=20?16:12,oil:max(12,ceil(12+(r.B.da2-r.A.da2)/2))});r=R()
 let kl=h=>T.keyL.filter(x=>x<=h-5).pop(),kf=d=>T.keyFor(+d).id
 put({kI:kf(c.dH1),lI:kl(r.LcH),kM:kf(c.dM2),lM:kl(+c.b2),kG:kf(c.dL4),lG:kl(+c.b4),kC:kf(c.dL1),lC:kl(r.Lc)})
 return c}
