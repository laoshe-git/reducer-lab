import {f} from './calc.js'
// geo 对应零件，site 对应安装位置，needs 按顺序列出前置条件和提示。
// dir 是单一平移的来向。成对件分两端，轴系、联轴器、带和护罩等按子件及装配阶段分别运动。
export const stages=[
 {id:1,name:'轴系装配',lead:'先辨认两根轴。低速轴先装键和大齿轮，挡油环、轴承分别从两端沿轴颈装入。',pre:['pinion','shaftL']},
 {id:2,name:'箱体装配',lead:'两根轴在箱座上方对齿后一起落座。合上箱盖，装定位销，紧固两组螺栓，最后装轴承盖。',pre:['base']},
 {id:3,name:'附件与润滑',lead:'安装各附件并加注润滑油。注意各附件的作用和安装位置。',pre:[]},
 {id:4,name:'电动机与传动件',lead:'减速器和电动机安装在同一机座上，用 V 带传动连接。',pre:['frame']},
 {id:5,name:'输送机装配',lead:'驱动滚筒先在机架上方预定位，装联轴器时落座。两只滚筒和托辊就位后再装输送带，最后装护罩。',pre:['stand','bin']}]
const boxAll=['pinion','slingH','bearingH','shaftL','gearKey','gear','slingL','bearingL','base','cover','dowel','sideBolts','edgeBolts','capHo','capHb','capLo','capLb','peep','gauge','drain','jack','oil']
// 两种方案均为剖分式箱体。轴承座孔合拢、定位并紧固后才可安装端盖。
export const capNeeds=[
 ['cover','应先将轴系对齿落座，合上箱盖，再装轴承盖。'],
 ['dowel','应先装定位销，确定箱盖与箱座的相对位置。'],
 ['sideBolts','应先拧紧轴承旁螺栓，再装轴承盖。'],
 ['edgeBolts','应先拧紧箱缘螺栓，再装轴承盖。']]
export const steps=[
 {id:'gearKey',st:1,geo:['gearKey'],site:'kwL',dir:[0,0,1],name:'普通平键',spec:g=>`${g.c.kG}×${g.c.lG}`,qty:1,mat:'45',std:'GB/T 1096',note:'键靠两侧面传递转矩，顶面与轮毂槽底留有间隙。'},
 {id:'gear',st:1,geo:['gear'],site:'seatL',dir:[0,1,0],name:'大齿轮',spec:g=>`m=${g.c.m}　z=${g.c.z2}　b=${g.c.b2}`,qty:1,mat:g=>g.c.mat2,needs:[['gearKey','应先装键。齿轮装上后，键无法装入键槽。']],note:'对准键槽，从低速轴的轴伸端装入大齿轮。轮毂一侧靠轴环定位，另一侧由挡油环压紧。'},
 {id:'slingL',st:1,geo:['slingL'],site:'slL',dir:[0,1,0],name:'挡油环',spec:g=>`内孔 ⌀${g.c.dL3}`,qty:2,mat:'Q235',needs:[['gear','应先装齿轮。挡油环靠在轮毂端面上，先装挡油环则齿轮无法装入。']],note:'两只挡油环从各自一端装入，分别靠紧轮毂和轴环，隔开齿轮油与轴承润滑脂。'},
 {id:'slingH',st:1,geo:['slingH'],site:'slH',dir:[0,1,0],name:'挡油环',spec:g=>`内孔 ⌀${g.c.dH3}`,qty:2,mat:'Q235',note:'小齿轮与轴做成一体，两只挡油环分别从轴的两端装入。'},
 {id:'bearingL',st:1,geo:['bearingL'],site:'brL',dir:[0,1,0],name:'深沟球轴承',spec:g=>`${g.c.brgL}　${g.r.bL.d}×${g.r.bL.D}×${g.r.bL.B}`,qty:2,mat:'轴承钢',std:'GB/T 276',needs:[['gear','应先装齿轮。轴承装上轴颈后，大齿轮无法装入。'],['slingL','应先装挡油环，否则轴承内侧没有轴向定位。']],note:'两只轴承分别从两端沿轴线装入。压装到轴颈上时，力应作用在内圈上。'},
 {id:'bearingH',st:1,geo:['bearingH'],site:'brH',dir:[0,1,0],name:'深沟球轴承',spec:g=>`${g.c.brgH}　${g.r.bH.d}×${g.r.bH.D}×${g.r.bH.B}`,qty:2,mat:'轴承钢',std:'GB/T 276',needs:[['slingH','应先装挡油环，否则轴承内侧没有轴向定位。']],note:'两只轴承分别从两端装入，内圈靠紧挡油环。高速轴轴承还承受带传动产生的载荷。'},
 {id:'setH',st:2,geo:['pinion','slingH','bearingH'],site:'boreH',dir:[0,0,1],name:'高速轴组件',spec:g=>`小齿轮 z=${g.c.z1}`,qty:1,sub:1,note:'高速轴轴伸朝向带轮一侧。两根轴在箱座上方对准齿与齿槽，再一起落座。'},
 {id:'setL',st:2,geo:['shaftL','gearKey','gear','slingL','bearingL'],site:'boreL',dir:[0,0,1],name:'低速轴组件',spec:g=>`大齿轮 z=${g.c.z2}`,qty:1,sub:1,note:'低速轴轴伸朝向输送机一侧。两根轴对齿落座后，检查啮合是否灵活。'},
 {id:'cover',st:2,geo:['cover'],site:'split',dir:[0,0,1],name:'箱盖',spec:g=>`HT200　壁厚 ${g.c.delta}`,qty:1,mat:'HT200',needs:[['setH','应先将高速轴装入箱座，再装箱盖。'],['setL','应先将低速轴装入箱座，再装箱盖。']],note:'剖分面涂密封胶，不允许加垫片，否则影响轴承座孔的圆度。'},
 {id:'dowel',st:2,geo:['dowel'],site:'pin',dir:[0,0,1],name:'圆锥销',spec:g=>`⌀10　对角布置`,qty:2,mat:'35',std:'GB/T 117',needs:[['cover','应先装箱盖，再装定位销。']],note:'先装定位销，再拧紧螺栓，以保证轴承座孔重装后的精度。'},
 {id:'sideBolts',st:2,geo:['sideBolts'],site:'sb',dir:[0,0,1],name:'六角头螺栓',spec:g=>`M${g.c.bs}×${Math.ceil((2*g.hb+g.c.bs*1.5+4)/5)*5}`,qty:6,mat:'8.8 级',std:'GB/T 5782',needs:[['cover','应先装箱盖。'],['dowel','应先装定位销，再拧紧螺栓，否则箱盖位置会偏移。']],note:'轴承旁螺栓位于凸台处，紧固时需留出扳手操作空间。'},
 {id:'edgeBolts',st:2,geo:['edgeBolts'],site:'eb',dir:[0,0,1],name:'六角头螺栓',spec:g=>`M${g.c.be}×${Math.ceil((2*g.bfl+g.c.be*1.5+3)/5)*5}`,qty:g=>g.eb.length,mat:'8.8 级',std:'GB/T 5782',needs:[['cover','应先装箱盖。'],['dowel','应先装定位销，再拧紧螺栓，否则箱盖位置会偏移。']],note:'箱缘螺栓保证剖分面密封，间距一般不超过 150～200 mm。'},
 {id:'capHo',st:2,geo:['capHo'],site:'pHo',dir:[0,-1,0],name:'透盖',spec:g=>`外径 ⌀${g.cH}　止口 ⌀${g.r.bH.D}　轴孔 ⌀${g.c.dH2}`,qty:1,mat:'HT150',cap:1,needs:capNeeds,note:'轴伸端采用透盖，槽内装毡圈密封。垫片厚度用来调整轴承间隙。'},
 {id:'capHb',st:2,geo:['capHb'],site:'pHb',dir:[0,1,0],name:'闷盖',spec:g=>`外径 ⌀${g.cH}　止口 ⌀${g.r.bH.D}`,qty:1,mat:'HT150',cap:1,needs:capNeeds,note:'无轴伸的一端采用闷盖。'},
 {id:'capLo',st:2,geo:['capLo'],site:'pLo',dir:[0,1,0],name:'透盖',spec:g=>`外径 ⌀${g.cL}　止口 ⌀${g.r.bL.D}　轴孔 ⌀${g.c.dL2}`,qty:1,mat:'HT150',cap:1,needs:capNeeds,note:'低速轴的轴伸在输送机一侧，透盖从轴伸端沿轴线装入。'},
 {id:'capLb',st:2,geo:['capLb'],site:'pLb',dir:[0,-1,0],name:'闷盖',spec:g=>`外径 ⌀${g.cL}　止口 ⌀${g.r.bL.D}`,qty:1,mat:'HT150',cap:1,needs:capNeeds,note:'轴承盖通过止口压紧轴承外圈，把轴向力传给箱体。'},
 {id:'drain',st:3,geo:['drain'],site:'low',dir:[1,0,0],name:'放油螺塞',spec:()=>'M16×1.5',qty:1,mat:'Q235',note:'位于油池最低处，换油时放出污油。'},
 {id:'gauge',st:3,geo:['gauge'],site:'mid',dir:[1,0,0],name:'圆形油标',spec:()=>'视孔 ⌀22',qty:1,note:'用于检查油面高度。油面过低则润滑不足，过高则搅油损失大。'},
 {id:'jack',st:3,geo:['jack'],site:'jk',dir:[0,0,1],name:'起盖螺钉',spec:()=>'M10',qty:1,mat:'8.8 级',note:'拆卸箱盖时，用它顶开涂有密封胶的剖分面。'},
 {id:'oil',st:3,geo:['oil'],site:'win',dir:[0,0,1],name:'齿轮油',spec:g=>`浸油深度 ${g.c.oil} mm　约 ${f((g.xr-g.xl)*2*g.Wi*(g.zoil+g.H-g.floor)/1e6,1)} L`,qty:1,needs:[['drain','应先装放油螺塞，否则润滑油会流出。'],['gauge','应先装油标，否则润滑油会流出，也无法检查油面高度。']],note:'从窥视孔加注，油面至油标中线。'},
 {id:'peep',st:3,geo:['peep'],site:'win',dir:[0,0,1],name:'窥视孔盖和通气器',spec:()=>'带通气螺塞',qty:1,mat:'Q235',needs:[['oil','应先从窥视孔加注润滑油，再装盖板。']],note:'运转时箱内温度和气压升高，通气器使箱内外气压平衡，防止渗漏。'},
 {id:'box',st:4,geo:[...boxAll,'foot'],site:'tb',dir:[0,0,1],name:'减速器',spec:g=>`中心距 ${g.a}　i=${f(g.r.u,2)}`,qty:1,sub:1,note:'输出轴朝输送机一侧。地脚螺栓随箱座落位，再从机座下方装上螺母。'},
 {id:'motor',st:4,geo:['motor'],site:'tm',dir:[0,0,1],name:'电动机',spec:g=>`${g.mot.id}　${g.mot.P} kW　${g.mot.n} r/min`,qty:1,note:'电动机装在导轨上，可移动位置，便于安装和张紧 V 带。'},
 {id:'pulley1',st:4,geo:['pulley1'],site:'sm',dir:[0,-1,0],name:'V 带轮',spec:g=>`d=${g.c.d1}　${g.c.zb} 槽　孔 ⌀${g.mot.D}`,qty:1,mat:'HT200',needs:[['motor','应先安装电动机。']],note:'小带轮装在电动机轴上。孔径要与电动机轴一致。'},
 {id:'pulley2',st:4,geo:['pulley2'],site:'sh',dir:[0,-1,0],name:'V 带轮',spec:g=>`d=${g.c.d2}　${g.c.zb} 槽　孔 ⌀${g.c.dH1}`,qty:1,mat:'HT200',needs:[['box','应先安装减速器。']],note:'大带轮装在高速轴轴伸上，轴端用挡圈压紧。两轮槽要对齐。'},
 {id:'belt',st:4,geo:['belt'],site:'bl',dir:[0,-1,0],name:'普通 V 带',spec:g=>`A${g.c.Ld}　${g.c.zb} 根`,qty:g=>g.c.zb,mat:'橡胶',std:'GB/T 11544',needs:[['pulley1','应先装好两个带轮，再装 V 带。'],['pulley2','应先装好两个带轮，再装 V 带。']],note:'先缩小中心距，装入轮槽后再张紧。动画分段展示柔性 V 带如何绕过两个带轮。'},
 {id:'drum',st:5,geo:['drum'],site:'head',dir:[0,0,1],name:'滚筒（带键）',spec:g=>`⌀${g.R*2}×${g.dw}`,qty:1,mat:'Q235',note:'驱动滚筒先在卸料端上方预定位，留出两轴端的装配空间，装联轴器时再落座。'},
 {id:'coupling',st:5,geo:['coupling'],site:'cp',dir:[0,0,1],name:'弹性柱销联轴器',spec:g=>`${g.c.coup}　孔 ⌀${g.c.dL1}`,qty:1,mat:'45',std:'GB/T 5014',needs:[['drum','应先将驱动滚筒预定位，再装联轴器。']],note:'先装平键，两个半联轴器分别从各自轴端装入。滚筒对中落座后，再穿入柱销。'},
 {id:'tail',st:5,geo:['tail'],site:'tailS',dir:[0,0,1],name:'滚筒（无键）',spec:g=>`⌀${g.R*2}×${g.dw}`,qty:1,mat:'Q235',note:'改向滚筒不传递动力，所以没有键。'},
 {id:'rollers',st:5,geo:['rollers'],site:'rail',dir:[0,0,1],name:'托辊',spec:()=>'⌀60　5 组',qty:5,mat:'Q235',note:'支承输送带和物料，减小输送带的下垂量。'},
 {id:'cbelt',st:5,geo:['cbelt'],site:'wrap',dir:[0,0,1],name:'输送带',spec:g=>`带宽 ${g.bw}`,qty:1,mat:'橡胶',needs:[['drum','应先装驱动滚筒。'],['tail','应先装改向滚筒。'],['rollers','应先装托辊，否则输送带会下垂。'],['coupling','驱动滚筒还在预装位置。应先装联轴器，使滚筒对中落座，再装输送带。']],note:'动画分段展示柔性输送带的绕行路径。输送带绕过两只滚筒，由托辊支承。'},
 {id:'guard',st:5,geo:['guard'],site:'safe',dir:[0,-1,0],name:'防护罩',spec:()=>'V 带和联轴器',qty:2,mat:'Q235',needs:[['coupling','应先装联轴器。'],['cbelt','应先装输送带。']],note:'V 带护罩沿轴向装入，联轴器护罩从上方落下。两处护罩装好后再试车。'}]
export const stepOf=Object.fromEntries(steps.map(s=>[s.id,s]))
export const val=(v,g)=>typeof v==='function'?v(g):v
export const sites={
 1:[['kwL',g=>[g.a,-1,g.c.dL4/2],'低速轴　中段键槽'],['seatL',g=>[g.a,-g.c.b2*.3,-g.c.dL4/2],'低速轴　齿轮轴段'],['slL',g=>[g.a,(g.c.b2/2+g.yb)/2,g.c.dL3/2],'低速轴　齿轮轴段外侧'],['brL',g=>[g.a,g.yb+g.r.bL.B/2,-g.c.dL3/2],'低速轴　两端轴颈'],['slH',g=>[0,-(g.c.b1/2+g.yb)/2,g.c.dH3/2],'高速轴　轴环外侧'],['brH',g=>[0,-g.yb-g.r.bH.B/2,-g.c.dH3/2],'高速轴　两端轴颈']],
 2:[['boreH',g=>[0,0,0],'高速轴轴承座孔'],['boreL',g=>[g.a,0,0],'低速轴轴承座孔'],['split',g=>[g.xr+g.c.delta+4,0,6],'剖分面'],['pin',g=>[...g.pins[1],g.bfl],'凸缘定位销孔'],['sb',g=>[g.bx[1],-g.by,g.hb],'轴承旁凸台螺栓孔'],['eb',g=>[...g.eb[0],g.bfl],'箱缘螺栓孔'],['pHo',g=>[0,-g.ys,0],'高速轴座孔　带轮侧'],['pHb',g=>[0,g.ys,0],'高速轴座孔　输送机侧'],['pLo',g=>[g.a,g.ys,0],'低速轴座孔　输送机侧'],['pLb',g=>[g.a,-g.ys,0],'低速轴座孔　带轮侧']],
 3:[['low',g=>[g.xr+g.c.delta+5,0,-g.H+g.floor+9],'箱座底部螺孔'],['mid',g=>[g.xr+g.c.delta+5,0,g.zg],'箱座侧壁孔'],['jk',g=>[...g.jack,g.bfl],'箱盖凸缘螺孔'],['win',g=>[g.a*.5,0,(g.r1+g.r2)/2+g.c.delta],'箱盖窥视孔']],
 4:[['tb',g=>[g.a/2,0,-g.H],'机座　减速器安装面'],['tm',g=>[g.xm,g.yms+g.mot.C+g.mot.B/2,-g.H+g.rail],'机座　电动机导轨'],['sm',g=>[g.xm,g.yp,g.zm],'电动机轴伸'],['sh',g=>[0,g.yp,0],'高速轴轴伸'],['bl',g=>[g.xm/2,g.yp,g.zm/2-60],'两带轮轮槽']],
 5:[['head',g=>[g.a,g.ydm,0],'机架　驱动端'],['tailS',g=>[g.xt,g.ydm,0],'机架　尾端'],['cp',g=>[g.a,g.yc1,0],'低速轴与滚筒轴之间'],['rail',g=>[g.a+g.Lcv*.4,g.ydm,0],'机架　中部'],['wrap',g=>[g.a+g.Lcv*.7,g.ydm,g.R],'滚筒外圆面'],['safe',g=>[g.xm*.45,g.yp-60,40],'外露旋转零件外侧']]}
// 装错位置时的解释
// 按实际孔径判断方向。型号与轴颈相同也不代表载荷等级与座孔匹配。
export function bearingFit(b,name,d){
 const a=Number(b.d),x=Number(d)
 const diff=a<x?'内孔太小，装不进去。':a>x?'内孔太大，配合太松。':'孔径相同，请核对轴承型号和座孔。'
 return `${b.id} 内径 ${a} mm，${name}轴颈 ${x} mm。${diff}`
}
const shaftNames={H:'高速轴',M:'中间轴',L:'低速轴'}
export function wrongSite(s,site,g){
 const n=s.id,b=g.r
 if(n==='gearKey')return '键应装入轴上的键槽。'
 // 两种方案共用。不同轴可能恰好使用同一型号轴承或同一直径的座孔。
 if(/^sling/.test(n)&&/^sl/.test(site)||/^bearing/.test(n)&&/^br/.test(site)){
  const from=n.slice(-1),to=site.slice(-1),d=k=>k==='M'?g.c.dM1:g.c['d'+k+'3']
  if(n.startsWith('sling')){
   if(+d(from)===+d(to))return `内孔相同，还要核对两侧长度和轴肩位置。这组挡油环配在${shaftNames[from]}上。`
   return `内孔 ⌀${d(from)}，${shaftNames[to]}该轴段直径为 ⌀${d(to)}，${+d(from)<+d(to)?'无法装入':'配合过松'}。`
  }
  if(b['b'+from].id===b['b'+to].id)return `两轴的轴承型号和内径相同，实训按轴分组。这组轴承对应${shaftNames[from]}。`
  return bearingFit(b['b'+from],shaftNames[to],d(to))
 }
 if((n==='setH'&&site==='boreL')||(n==='setL'&&site==='boreH'))return '请核对轴伸方向。高速轴朝带轮一侧，低速轴朝输送机一侧。'
 if(s.cap&&/^p[HML]/.test(site)){
  const out=site==='pHo'||site==='pLo'
  if(out&&s.name==='闷盖')return '该端有轴伸，应采用透盖。'
  if(!out&&s.name==='透盖')return '该端无轴伸，应采用闷盖，以免漏油和进入灰尘。'
  if(b['b'+n[3]].D===b['b'+site[1]].D)return `两处座孔直径相同，请按轴分组装配。所选${s.name}对应${shaftNames[n[3]]}。`
  return '止口直径与轴承座孔不符，请核对所配的轴。'
 }
 if(n==='sideBolts'&&site==='eb')return '这组螺栓用于紧固轴承旁凸台，请核对螺栓长度和安装孔位置。'
 if(n==='edgeBolts'&&site==='sb')return '这组螺栓用于紧固箱缘，请核对螺栓长度和安装孔位置。'
 if(n==='dowel')return '定位销应装入凸缘对角布置的销孔。'
 if((n==='drain'&&site==='mid'))return '放油螺塞应装在油池最低处，否则污油无法放净。'
 if((n==='gauge'&&site==='low'))return '油标应装在油面高度处，装在箱底无法检查油面。'
 if(n==='pulley1'&&site==='sh')return '小带轮是主动带轮，应装在电动机轴上。'
 if(n==='pulley2'&&site==='sm')return '大带轮是从动带轮，应装在高速轴上。'
 if(n==='drum'&&site==='tailS')return '带键的是驱动滚筒，应与联轴器连接，装在驱动端。'
 if(n==='tail'&&site==='head')return '该滚筒为改向滚筒，没有键，不能传递转矩。'
 return '安装位置有误。请根据零件的形状、尺寸和作用重新选择。'}
export const partName={pinion:'高速轴（齿轮轴）',shaftL:'低速轴',gearKey:'大齿轮键',gear:'大齿轮',slingH:'高速轴挡油环',slingL:'低速轴挡油环',bearingH:'高速轴轴承',bearingL:'低速轴轴承',base:'箱座',cover:'箱盖',dowel:'定位销',sideBolts:'轴承旁螺栓',edgeBolts:'箱缘螺栓',capHo:'高速轴透盖',capHb:'高速轴闷盖',capLo:'低速轴透盖',capLb:'低速轴闷盖',peep:'窥视孔盖和通气器',gauge:'油标',drain:'放油螺塞',jack:'起盖螺钉',oil:'齿轮油',frame:'机座',foot:'地脚螺栓',motor:'电动机',pulley1:'小带轮',pulley2:'大带轮',belt:'V 带',guard:'防护罩',coupling:'联轴器',stand:'输送机机架',drum:'驱动滚筒',tail:'改向滚筒',rollers:'托辊',cbelt:'输送带',bin:'料箱'}
export const made=['pinion','shaftL','gear','slingH','slingL','base','cover','capHo','capHb','capLo','capLb','pulley1','pulley2','frame','drum','tail','stand']
// ───── 界面配置。两种方案各一份，字段相同
const rot=['pinion','slingH','bearingH','shaftL','gear','slingL','bearingL'],shell=['base','cover','capHo','capHb','capLo','capLb','sideBolts','edgeBolts','oil']
export const ui={id:1,name:'V 带＋一级直齿轮减速器',brief:'电动机经 V 带驱动一级圆柱齿轮减速器，再经联轴器带动滚筒。',front:'带轮侧',
 need:{1:['motor'],2:['motor','d1','d2','a0','Ld','zb'],3:['m','z1','z2','b1','b2'],4:['dH1','dH2','dH3','dH4','brgH','coup','dL1','dL2','dL3','dL4','dL5','brgL'],5:['delta','bf','bs','be','D1','D2','D3','Db','oil'],6:['kP','lP','kG','lG','kC','lC']},
 showAt:{1:['motor'],2:['motor','pulley1','pulley2','belt'],3:['pinion','gear'],4:rot,5:[...rot,...shell],6:[...rot,...shell,'gearKey','dowel','peep','gauge','drain','pulley2','jack']},
 caps:['','电动机按机座号尺寸生成','带轮和 V 带按所选直径、根数和中心距生成','齿轮按所选模数和齿数生成，轴径在第 4 步确定','两根轴的轴系零件','箱体剖分面通过两轴线，箱盖已透明','减速器总成'],
 stepView:{2:[-.5,-1.3,.45]},autoBrg:[['brgH','dH3'],['brgL','dL3']],
 driven:{pinion:['z1','m','b1','dH1','dH2','dH3','dH4','kP','lP'],shaftL:['dL1','dL2','dL3','dL4','dL5','kG','lG','kC','lC'],gear:['z2','m','b2','dL4','kG'],gearKey:['kG','lG','dL4'],bearingH:['brgH'],bearingL:['brgL'],slingH:['dH3','brgH','D2','D3'],slingL:['dL3','brgL','D2','D3'],base:['a','b1','delta','D1','D2','Db','bf','bs','be'],cover:['a','b1','delta','D1','D2','bs','be'],sideBolts:['bs'],edgeBolts:['be'],foot:['bf'],capHo:['brgH','dH2'],capHb:['brgH'],capLo:['brgL','dL2'],capLb:['brgL'],pulley1:['d1','zb','motor'],pulley2:['d2','zb','dH1','kP'],belt:['Ld','zb','d1','d2'],motor:['motor'],coupling:['coup','dL1','kC'],drum:['dL1'],oil:['oil'],frame:['motor','ab','a']},
 bom:['base','cover','pinion','shaftL','gear','gearKey','slingH','slingL','bearingH','bearingL','capHo','capHb','capLo','capLb','dowel','sideBolts','edgeBolts','peep','gauge','drain','jack','motor','pulley1','pulley2','belt','foot','frame','drum','tail','coupling','rollers','cbelt','stand','guard'],
 rows:g=>{let c=g.c;return {pinion:[`m=${c.m} z=${c.z1} 齿轮轴 总长 ${f(g.y0+g.r.Bp-2+g.yb+g.r.bH.B+1,0)}`,1,c.mat1],shaftL:[`最大 ⌀${c.dL5} 总长 ${f(g.y0+g.r.Lc-2+g.yb+g.r.bL.B+1,0)}`,1,'45 调质']}},
 viewSet:{1:['pinion','shaftL','gear','bearingL','bearingH'],2:['base','cover','capHo','capLo'],3:['base','cover'],4:['frame','motor','pulley1','pulley2','cover'],5:['stand','frame','motor','drum','tail','bin']},
 off:{pinion:[-90,0,0],slingH:[-90,0,0],bearingH:[-90,0,0]},siteOff:s=>/H$/.test(s)?-90:0,
 up:['pinion','slingH','bearingH','shaftL','gearKey','gear','slingL','bearingL'],ev4:{pulley2:[0,-190,0],pulley1:[0,-190,0],belt:[0,-330,0]},
 dials:['电动机','Ⅰ 轴','Ⅱ 轴'],speeds:(nm,w1,r)=>[f(nm,0),f(w1,0),f(w1/r.u,1)],ratio1:c=>c.d2/c.d1,
 looks:[['all','整机'],['gear','齿轮',['pinion','gear'],[-.12,-.42,1.1]],['belt','V 带',['pulley1','pulley2'],[-.35,-1.35,.35]],['coup','联轴器',['coupling','capLo'],[-1,-.12,.95]],['end','卸料端',['drum','bin','coupling'],[-1.1,-.4,.45]]],
 geoText:'间隙、浸油深度、壁厚、包角等均满足要求',basis:'带传动、齿轮、轴、轴承和键的常用设计公式',clashNote:'，防护罩参与检查，V 带、输送带和齿轮油不参与检查，按不同组件之间重叠体积大于 8 mm³ 判定干涉',gearSteps:[3],beltStep:2}
