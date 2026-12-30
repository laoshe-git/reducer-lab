import {f} from './calc2.js'
import * as A from './assembly.js'
export {val} from './assembly.js'
// 方案二：二级展开式减速器的装配
export const stages=[
 {id:1,name:'轴系装配',lead:'先按直径和齿数区分各轴上的零件。两只大齿轮装入方向相反，挡油环、轴承分别从两端装入。',pre:['pinion','shaftM','shaftL']},
 {id:2,name:'箱体装配',lead:'三根轴在箱座上方对齿后一起落座。合上箱盖，装定位销，紧固两组螺栓，最后装轴承盖。',pre:['base']},
 A.stages[2],
 {id:4,name:'电动机与联轴器',lead:'两端分别装好半联轴器，在高速轴侧预插柱销。电动机对中后沿轴向靠拢，最后固定。',pre:['frame']},
 A.stages[4]]
const old=A.stepOf,axis={H:['高速轴','bH','brgH'],M:['中间轴','bM','brgM'],L:['低速轴','bL','brgL']}
const sling=(k,d,needs,note)=>({id:'sling'+k,st:1,geo:['sling'+k],site:'sl'+k,dir:[0,1,0],name:'挡油环',spec:g=>`内孔 ⌀${g.c[d]}　外径 ⌀${g.r[axis[k][1]].D-3}`,qty:2,mat:'Q235',needs,note})
const bearing=(k,needs,note)=>({id:'bearing'+k,st:1,geo:['bearing'+k],site:'br'+k,dir:[0,1,0],name:'深沟球轴承',spec:g=>{let b=g.r[axis[k][1]];return `${b.id}　${b.d}×${b.D}×${b.B}`},qty:2,mat:'轴承钢',std:'GB/T 276',needs,note})
const cap=(id,k,out,site,dir,x={})=>({id,st:2,geo:[id],site,dir,name:out?'透盖':'闷盖',spec:g=>{let s=g.sh['HML'.indexOf(k)];return `外径 ⌀${s.cap}　止口 ⌀${s.b.D}${out?`　轴孔 ⌀${g.c[out]}`:''}`},qty:1,mat:'HT150',cap:1,needs:A.capNeeds,...x})
const wheel=(n,seat,z,m,b,mat,key,note)=>({id:'gear'+n,st:1,geo:['gear'+n],site:'seat'+n,dir:[0,n===2?1:-1,0],name:'大齿轮',spec:g=>`m=${g.c[m]}　z=${g.c[z]}　b=${g.c[b]}　孔 ⌀${g.c[seat]}`,qty:1,mat:g=>g.c[mat],needs:[[key,'应先装键。齿轮装上后，键无法装入键槽。']],note})
const key=(n,k,l,note)=>({id:'key'+n,st:1,geo:['key'+n],site:'kw'+n,dir:[0,0,1],name:'普通平键',spec:g=>`${g.c[k]}×${g.c[l]}`,qty:1,mat:'45',std:'GB/T 1096',note})
const inBox=['pinion','slingH','bearingH','shaftM','key2','gear2','slingM','bearingM','shaftL','key4','gear4','slingL','bearingL']
const boxAll=[...inBox,'base','cover','dowel','sideBolts','edgeBolts','capHo','capHb','capM','capLo','capLb','peep','gauge','drain','jack','oil']
const lid=[['setH','应先将高速轴装入箱座，再装箱盖。'],['setM','应先将中间轴装入箱座，再装箱盖。'],['setL','应先将低速轴装入箱座，再装箱盖。']]
export const steps=[
 key(2,'kM','lM','中间轴转矩较小，键的截面也较小。截面由轴径决定，长度由轮毂决定。'),
 wheel(2,'dM2','z2','m1','b2','mat2','key2','从输送机侧沿中间轴装入高速级大齿轮。它与中间轴上的小齿轮 z₃ 转速相同。'),
 key(4,'kG','lG','键靠两侧面传递转矩，顶面与轮毂槽底留有间隙。'),
 wheel(4,'dL4','z4','m2','b4','mat4','key4','从电动机侧装入低速级大齿轮。低速轴另一侧有轴环，不能从那一端套入。'),
 sling('M','dM1',[['gear2','应先装齿轮。挡油环靠在轮毂端面上，先装挡油环则齿轮无法装入。']],'两只挡油环长短不同，从两端分别装入，靠紧大齿轮轮毂端面和轴肩。'),
 sling('L','dL3',[['gear4','应先装齿轮。挡油环靠在轮毂端面上，先装挡油环则齿轮无法装入。']],'两只挡油环从两端分别装入，隔开齿轮油与轴承润滑脂。'),
 sling('H','dH3',undefined,'小齿轮与轴做成一体，两只挡油环从两端分别装入，靠紧轴肩。'),
 bearing('M',[['gear2','应先装齿轮。轴承装上轴颈后，大齿轮无法装入。'],['slingM','应先装挡油环，否则轴承内侧没有轴向定位。']],'中间轴承受两对齿轮的作用力。两只轴承分别从轴的两端装入。'),
 bearing('L',[['gear4','应先装齿轮。轴承装上轴颈后，大齿轮无法装入。'],['slingL','应先装挡油环，否则轴承内侧没有轴向定位。']],'两只轴承分别从两端装入，内圈靠紧挡油环。注意核对轴承内径与轴颈直径。'),
 bearing('H',[['slingH','应先装挡油环，否则轴承内侧没有轴向定位。']],'两只轴承分别从两端沿轴线装入。压装到轴颈上时，力应作用在内圈上。'),
 {id:'setH',st:2,geo:['pinion','slingH','bearingH'],site:'boreH',dir:[0,0,1],name:'高速轴组件',spec:g=>`小齿轮 z=${g.c.z1}`,qty:1,sub:1,note:'高速轴轴伸朝向电动机。小齿轮与中间轴的大齿轮在箱座上方对齿。'},
 {id:'setM',st:2,geo:['shaftM','key2','gear2','slingM','bearingM'],site:'boreM',dir:[0,0,1],name:'中间轴组件',spec:g=>`z=${g.c.z2} 与 z=${g.c.z3}`,qty:1,sub:1,note:'中间轴两端均不外伸。两级齿轮在箱座上方对齿，三根轴一起落座。'},
 {id:'setL',st:2,geo:['shaftL','key4','gear4','slingL','bearingL'],site:'boreL',dir:[0,0,1],name:'低速轴组件',spec:g=>`大齿轮 z=${g.c.z4}`,qty:1,sub:1,note:'低速轴轴伸朝向输送机。三根轴对齿落座后，检查高速级大齿轮齿顶与低速轴之间的间隙 e。'},
 {...old.cover,needs:lid},old.dowel,{...old.sideBolts,qty:8},old.edgeBolts,
 cap('capHo','H','dH2','pHo',[0,-1,0],{note:'高速轴轴伸在电动机一侧，采用透盖，槽内装毡圈密封。'}),
 cap('capHb','H','','pHb',[0,1,0],{note:'无轴伸的一端采用闷盖。'}),
 cap('capM','M','','pM',[0,1,0],{qty:2,note:'中间轴两端均不外伸，两只闷盖分别从两侧沿轴线装入。'}),
 cap('capLo','L','dL2','pLo',[0,1,0],{note:'低速轴的轴伸在输送机一侧，透盖从轴伸端沿轴线装入。'}),
 cap('capLb','L','','pLb',[0,-1,0],{note:'轴承盖通过止口压紧轴承外圈，把轴向力传给箱体。'}),
 old.drain,old.gauge,old.jack,
 {...old.oil,spec:g=>`两级浸油 ${f(g.r.oil2)} 和 ${g.c.oil} mm　约 ${f((g.xr-g.xl)*2*g.Wi*(g.zoil+g.H-g.floor)/1e6,1)} L`,note:'从窥视孔加注，油面至油标中线。两个大齿轮都应浸油，因此分配传动比时应使两者直径接近。'},old.peep,
 {...old.box,geo:[...boxAll,'foot'],spec:g=>`中心距 ${f(g.a1,2)}＋${f(g.a2,2)}　i=${f(g.r.u,2)}`,note:'高速轴朝电动机一侧，低速轴朝输送机一侧。地脚螺栓随箱座落位，再从机座下方装上螺母。'},
 {...old.motor,site:'tm',note:'电动机先预定位，留出两端装半联轴器和高速轴侧预插柱销的空间。对中后沿轴向靠拢，再固定电动机。'},
 {id:'couplingH',st:4,geo:['couplingH'],site:'cH',dir:[0,0,1],name:'弹性柱销联轴器',spec:g=>`${g.c.coupH}　孔 ⌀${g.mot.D} 和 ⌀${g.c.dH1}`,qty:1,mat:'45',std:'GB/T 5014',needs:[['box','应先安装减速器，再装联轴器。'],['motor','应先将电动机预定位，再装联轴器。']],note:'装好平键和两端的半联轴器，在高速轴侧预插柱销。电动机对中后沿轴向靠拢，最后固定电动机。'},
 old.drum,{...old.coupling,spec:g=>`${g.c.coup}　孔 ⌀${g.c.dL1}`},old.tail,old.rollers,old.cbelt,
 {...old.guard,spec:()=>'两个联轴器',dir:[0,0,1],note:'两只联轴器护罩分别从上方落下。两处护罩装好后再试车。'}]
export const stepOf=Object.fromEntries(steps.map(s=>[s.id,s]))
const pick=(n,ids)=>A.sites[n].filter(s=>ids.includes(s[0]))
export const sites={
 1:[['kw2',g=>[g.a1,g.yA-1,g.c.dM2/2],'中间轴　键槽'],['seat2',g=>[g.a1,g.yA-g.c.b2*.3,-g.c.dM2/2],'中间轴　齿轮轴段'],['slM',g=>[g.a1,(g.ysd+g.yb)/2,g.c.dM1/2],'中间轴　齿轮轴段外侧'],['brM',g=>[g.a1,g.yb+g.r.bM.B/2,-g.c.dM1/2],'中间轴　两端轴颈'],
  ['kw4',g=>[g.a,g.yB+1,g.c.dL4/2],'低速轴　键槽'],['seat4',g=>[g.a,g.yB+g.c.b4*.3,-g.c.dL4/2],'低速轴　齿轮轴段'],['slL',g=>[g.a,-(g.ysd+g.yb)/2,g.c.dL3/2],'低速轴　齿轮轴段外侧'],['brL',g=>[g.a,-g.yb-g.r.bL.B/2,-g.c.dL3/2],'低速轴　两端轴颈'],
  ['slH',g=>[0,-(g.ysd+g.yb)/2,g.c.dH3/2],'高速轴　轴肩外侧'],['brH',g=>[0,-g.yb-g.r.bH.B/2,-g.c.dH3/2],'高速轴　两端轴颈']],
 2:[['boreH',g=>[0,0,0],'高速轴轴承座孔'],['boreM',g=>[g.a1,0,0],'中间轴轴承座孔'],['boreL',g=>[g.a,0,0],'低速轴轴承座孔'],...pick(2,['split','pin','sb','eb']),
  ['pHo',g=>[0,-g.ys,0],'高速轴座孔　电动机侧'],['pHb',g=>[0,g.ys,0],'高速轴座孔　输送机侧'],['pM',g=>[g.a1,-g.ys,0],'中间轴座孔　两侧'],['pLo',g=>[g.a,g.ys,0],'低速轴座孔　输送机侧'],['pLb',g=>[g.a,-g.ys,0],'低速轴座孔　电动机侧']],
 3:[...pick(3,['low','mid','jk']),['win',g=>[(g.arcs[g.top[0]][0]+g.a)/2,0,(g.arcs[g.top[0]][1]+g.r2)/2+g.c.delta],'箱盖窥视孔']],
 4:[['tb',g=>[g.a/2,0,-g.H],'机座　减速器安装面'],['tm',g=>[0,g.yms-g.mot.C-g.mot.B/2,-g.mot.H],'机座　电动机安装面'],['cH',g=>[0,-g.yh,0],'电动机轴与高速轴之间']],
 5:[...pick(5,['head','tailS','cp','rail','wrap']),['safe',g=>[0,-g.yh,g.r.cpH.D/2+30],'外露旋转零件外侧']]}
export function wrongSite(s,site,g){
 const n=s.id,c=g.c
 if(/^key/.test(n)){
  if(!/^kw/.test(site))return '键应装入轴上的键槽。'
  const which=n==='key2'?'中间轴':'低速轴'
  const diff=c.kM!==c.kG?'截面不同':+c.lM!==+c.lG?'截面相同，长度不同':'截面和长度相同，实训按轴分组'
  return `两件平键${diff}。所选平键对应${which}。`
 }
 if(/^gear/.test(n)&&/^seat/.test(site))return n==='gear2'?`这是高速级大齿轮，模数 ${c.m1}，应与高速轴上的小齿轮啮合，装在中间轴上。`:`这是低速级大齿轮，模数 ${c.m2}，应与中间轴上的 z₃ 啮合，装在低速轴上。`
 if(/^set/.test(n)&&/^bore/.test(site))return n==='setM'?'中间轴两端都不外伸，应装在高速轴与低速轴之间。':n==='setH'?'高速轴上的小齿轮应与中间轴上的大齿轮啮合。':'低速轴上的大齿轮应与中间轴上的小齿轮啮合。'
 if(n==='box'||n==='motor')return site==='cH'?'此处应装联轴器，连接两轴。':n==='motor'?'此处为减速器安装面。电动机应装在电动机安装面上，使其轴线与高速轴重合。':'此处为电动机安装面，地脚孔尺寸与减速器不符。'
 if(n==='couplingH')return '联轴器应装在电动机轴与高速轴之间。'
 return A.wrongSite(s,site,g)}
export const partName={...A.partName,pinion:'高速轴（齿轮轴）',shaftM:'中间轴（齿轮轴）',key2:'高速级大齿轮键',gear2:'高速级大齿轮',key4:'低速级大齿轮键',gear4:'低速级大齿轮',slingM:'中间轴挡油环',bearingM:'中间轴轴承',capM:'中间轴闷盖',couplingH:'高速轴联轴器',coupling:'低速轴联轴器'}
export const made=['pinion','shaftM','gear2','shaftL','gear4','slingH','slingM','slingL','base','cover','capHo','capHb','capM','capLo','capLb','frame','drum','tail','stand']

const rot=inBox.filter(x=>!/^key/.test(x)),shell=['base','cover','capHo','capHb','capM','capLo','capLb','sideBolts','edgeBolts','oil'],U=A.ui
const L=100
export const ui={...U,id:2,name:'二级展开式直齿轮减速器',brief:'电动机经联轴器直接驱动二级展开式圆柱齿轮减速器，再经联轴器带动滚筒。没有带传动。',front:'电动机侧',
 need:{1:['motor'],2:['m1','z1','z2','b1','b2'],3:['m2','z3','z4','b3','b4'],4:['coupH','dH1','dH2','dH3','dH4','brgH','dM1','dM2','dM3','brgM','coup','dL1','dL2','dL3','dL4','dL5','brgL'],5:['delta','bf','bs','be','D1','D2','D3','D4','Db','oil'],6:['kI','lI','kM','lM','kG','lG','kC','lC']},
 showAt:{1:['motor'],2:['pinion','gear2'],3:['pinion','gear2','shaftM','gear4'],4:rot,5:[...rot,...shell],6:[...rot,...shell,'key2','key4','dowel','peep','gauge','drain','jack']},
 caps:['','电动机按机座号尺寸生成','高速级齿轮按所选模数和齿数生成，轴径在第 4 步确定','两级齿轮，左侧为高速级，右侧为低速级','三根轴的轴系零件。注意高速级大齿轮与低速轴的间隙','箱体剖分面通过三根轴线，箱盖已透明','减速器总成'],
 stepView:{1:[-.75,1.15,.72],2:[-.45,-.8,1],3:[-.3,-.75,1.05],4:[-.3,-.75,1.05]},autoBrg:[['brgH','dH3'],['brgM','dM1'],['brgL','dL3']],
 driven:{...U.driven,pinion:['z1','m1','b1','dH1','dH2','dH3','dH4','kI','lI'],shaftM:['z3','m2','b3','dM1','dM2','dM3','kM','lM'],gear2:['z2','m1','b2','dM2','kM'],key2:['kM','lM','dM2'],gear4:['z4','m2','b4','dL4','kG'],key4:['kG','lG','dL4'],bearingM:['brgM'],slingM:['dM1','brgM','D2','D3'],capM:['brgM'],base:['a_1','a_2','b1','b3','D4','delta','D1','D2','Db','bf','bs','be'],cover:['a_1','a_2','b1','b3','D4','delta','D1','D2','bs','be'],couplingH:['coupH','motor','dH1','kI'],frame:['motor','a_1','a_2']},
 bom:['base','cover','pinion','shaftM','gear2','key2','shaftL','gear4','key4','slingH','slingM','slingL','bearingH','bearingM','bearingL','capHo','capHb','capM','capLo','capLb','dowel','sideBolts','edgeBolts','peep','gauge','drain','jack','motor','couplingH','foot','frame','drum','tail','coupling','rollers','cbelt','stand','guard'],
 rows:g=>{let c=g.c,r=g.r;return {pinion:[`m=${c.m1} z=${c.z1} 齿轮轴 总长 ${f(g.yh-2+g.yb+r.bH.B+1,0)}`,1,c.mat1],shaftM:[`m=${c.m2} z=${c.z3} 齿轮轴 总长 ${f(2*(g.yb+r.bM.B+1),0)}`,1,c.mat3],shaftL:[`最大 ⌀${c.dL5} 总长 ${f(g.y0+r.Lc-2+g.yb+r.bL.B+1,0)}`,1,'45 调质'],foot:[`M${c.bf}`,6,'8.8 级']}},
 viewSet:{1:['pinion','shaftM','gear2','shaftL','gear4','bearingL','bearingH'],2:['base','cover','capHo','capLo'],3:['base','cover'],4:['frame','motor','cover'],5:['stand','frame','motor','drum','tail','bin']},
 off:Object.fromEntries([...['pinion','slingH','bearingH'].map(k=>[k,[-90,0,0]]),...['shaftL','key4','gear4','slingL','bearingL'].map(k=>[k,[L,0,0]])]),siteOff:s=>/H$/.test(s)?-90:/[4L]$/.test(s)?L:0,
 up:inBox,ev4:{motor:[0,-120,0],couplingH:[0,0,260]},
 dials:['电动机、Ⅰ 轴','Ⅱ 轴','Ⅲ 轴'],speeds:(nm,w1,r)=>[f(nm,0),f(w1/r.A.u,0),f(w1/r.u,1)],ratio1:()=>1,
 looks:[['all','整机'],['g1','高速级',['pinion','gear2'],[-.3,-.42,1.1]],['g2','低速级',['shaftM','gear4'],[-.2,-.5,1.1]],['gap','齿轮与轴间隙',['gear2','gear4'],[.05,.8,.8]],['cH','高速轴联轴器',['couplingH','capHo'],[-1,-.5,.7]],['end','卸料端',['drum','bin','coupling'],[-1.1,-.4,.45]]],
 geoText:'间隙、两级浸油深度、壁厚等均满足要求',basis:'齿轮、轴、轴承和键的常用设计公式，以及设计手册的推荐取值',clashNote:'，防护罩参与检查，输送带和齿轮油不参与检查，按不同组件之间重叠体积大于 8 mm³ 判定干涉',gearSteps:[2,3],beltStep:0}
