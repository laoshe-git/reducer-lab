import * as A from './assembly.js'
import * as B from './assembly2.js'
const U=A.ui,V=B.ui
const keep=id=>!['pulley1','pulley2','belt'].includes(id)
export const val=A.val,stages=A.stages.map(s=>s.id===4?B.stages[3]:s)
export const steps=A.steps.filter(s=>keep(s.id)).flatMap(s=>{
 if(s.id==='motor')return [B.stepOf.motor,B.stepOf.couplingH]
 if(s.id==='guard')return [B.stepOf.guard]
 return [{...s,note:s.note?.replace('高速轴轴承还承受带传动产生的载荷。','直联输入端按纯转矩计算。').replaceAll('带轮','电动机')}]
})
export const stepOf=Object.fromEntries(steps.map(s=>[s.id,s]))
export const sites={...A.sites,4:B.sites[4],5:B.sites[5]}
export const wrongSite=(s,site,g)=>s.st===4?B.wrongSite(s,site,g):A.wrongSite(s,site,g)?.replace('高速轴轴承还承受带传动产生的载荷。','直联输入端按纯转矩计算。').replaceAll('带轮','电动机')
export const made=A.made.filter(keep),partName={...A.partName,couplingH:B.partName.couplingH,coupling:B.partName.coupling}
export const ui={...U,id:3,name:'一级直齿轮减速器（直联）',brief:'电动机经联轴器直联高速轴，一对齿轮完成减速，低速轴经联轴器带动滚筒。',front:V.front,
 need:{...U.need,2:['motor','coupH']},showAt:{...U.showAt,2:['motor','couplingH'],6:U.showAt[6].filter(keep)},
 caps:U.caps.map((s,i)=>i===2?'电动机与输入联轴器':s),stepView:V.stepView,
 driven:{...U.driven,couplingH:['coupH','motor','dH1','kP'],frame:['motor','a']},
 bom:U.bom.map(x=>x==='pulley2'?'couplingH':x).filter(keep),viewSet:{...U.viewSet,4:V.viewSet[4]},ev4:V.ev4,ratio1:()=>1,
 looks:U.looks.map(x=>x[0]==='belt'?V.looks.find(y=>y[0]==='cH'):x),
 basis:V.basis,geoText:'间隙、浸油深度和壁厚等均满足要求',clashNote:V.clashNote,beltStep:0}
