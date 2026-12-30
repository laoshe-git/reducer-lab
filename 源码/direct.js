// 一级直联。沿用单对齿轮、两根轴和箱体的几何与校核，输入端采用双半联轴器。
import * as A from './calc.js'
import * as B from './calc2.js'
import * as G from './geo.js'
import * as T from './data.js'
const {Q,f}=A
export const ETA=.99**4*.97*.96
export const textChoice=new Set([...A.textChoice,'coupH'])
export const steps=A.steps.map((s,i)=>({...s,...[
 {lead:'由拉力、带速和滚筒直径选电动机，一级齿轮承担全部减速。原题组所需传动比较大，建议选六极电机，并与二级方案比较箱体尺寸。'},
 {name:'直联输入与选型',lead:'电动机通过弹性柱销联轴器直联高速轴。按转矩和电机轴径初选，在第 4 步核对另一端孔径。'},
 {lead:'按总传动比选齿数，计算几何尺寸并校核齿面和齿根强度。'}, {},
 {lead:'确定箱壁、轴承座与支点距。联轴器只传递转矩，忽略附加径向力。'}
][i]}))
const replacements={
 brgH:{...A.fieldOf.brgH,note:'按轴承段直径选择，按齿轮载荷复核寿命'},
 eta:Q('eta',1,'总效率 η','','eta','η=η联²η轴承²η齿轮η筒',()=> '0.99²×0.99²×0.97×0.96',.01,3),
 z2:{...A.fieldOf.z2,note:'按 i × z₁ 取整，优先选互质齿数并复核带速'},
 lq:Q('lq',5,'输入联轴器中心至近支点','mm','lq','L座+27−Δ₃−B/2+联轴器毂长/2',r=>[r.Ls,'+27−',r.c.D3,'−',r.bH?.B/2,'+',r.LcH/2].join(''),.01),
 RH:Q('RH',6,'高速轴单侧轴承载荷','N','RH','Fₜ/(2cos20°)，小齿轮居中',r=>f(r.Ft,1)+'÷(2×cos20°)',.03,0),
 seH:Q('seH',6,'高速轴齿轮处弯扭应力','MPa','seH','M=FₙLⅠ/4，σ=√(M²+(600TⅠ)²)/(0.1d³)，d 按轴环直径估算',r=>'√('+f(r.MH,0)+'²+'+f(600*r.T1,0)+'²)÷(0.1×'+r.c.dH4+'³)',.04),
 lP:{...A.fieldOf.lP,label:'高速轴联轴器键　长度',note:'比输入端半联轴器毂长短 5～10 mm'}
}
export const fields=A.fields.flatMap(x=>{
 if(x.id==='ib')return [
 Q('n1',2,'高速轴转速','r/min','n1','nⅠ=n电',r=>f(r.motor?.n,0),.01),
 Q('P1',2,'高速轴功率','kW','P1','PⅠ=0.99Pd',r=>'0.99×'+f(r.Pd,3),.01,3),
 Q('T1',2,'高速轴转矩','N·m','T1','9550PⅠ/nⅠ',r=>'9550×'+f(r.P1,3)+'÷'+f(r.n1),.02),
 Q('TcH',2,'输入联轴器计算转矩','N·m','TcH','1.5TⅠ',r=>'1.5×'+f(r.T1,2),.02),
 {...B.fieldOf.coupH,step:2}]
 if(x.step===2||['ig','n1','T1'].includes(x.id))return []
 if(replacements[x.id])return replacements[x.id]
 const fix=s=>s?.replaceAll('大带轮','高速轴联轴器').replaceAll('带轮','联轴器')
 return [{...x,label:fix(x.label),note:fix(x.note)}]
})
export const fieldOf=Object.fromEntries(fields.map(x=>[x.id,x]))
const direct={fields,fieldOf,textChoice,ETA}
export const derive=(t,c)=>A.derive(t,c,direct),reference=t=>A.reference(t,direct)
export const {defaults,calcOK,fixStep}=A
export const stepFields=n=>fields.filter(x=>x.step===n)
export function checks(r){
 const out=A.checks(r).map(x=>({...x,name:x.name.replaceAll('带轮','联轴器'),msg:x.msg.replace('或带轮直径','').replace('或减小带的压力和悬臂长度','或增大轴承规格').replace('轴颈处应力超过许用值。应增大轴承段直径或缩短悬臂。','增大高速轴控制截面或减小支点距。')}))
 const k=r.cpH
 if(k){
  if(r.n1>k.n)out.push({step:2,lv:'hard',bad:true,name:'输入转速',msg:'输入转速超过联轴器许用转速。'})
  for(const [step,d,n] of [[2,r.motor?.D,'电动机'],[4,r.c.dH1,'高速轴']])if(d<k.d0||d>k.d1)out.push({step,lv:'hard',bad:true,name:n+'轴径',msg:k.id+' 允许孔径 '+k.d0+'～'+k.d1+' mm，请核对 '+d+' mm 轴端。'})
  if(r.TcH>0)out.push({step:2,lv:'warn',bad:r.TcH>k.Tn,name:'高速轴联轴器转矩',val:f(r.TcH)+' N·m',limit:'≤ '+k.Tn+' N·m',sf:k.Tn/r.TcH,part:'couplingH',msg:'公称转矩不足，请改选联轴器。'})
 }
 return out
}
export function stepState(n,t,c){
 const r=derive(t,c),fs=stepFields(n),filled=fs.every(x=>c[x.id]!=null&&c[x.id]!==''),right=fs.every(x=>x.kind!=='calc'||calcOK(x,r,c)),hard=checks(r).filter(x=>x.step===n&&x.lv==='hard'&&x.bad)
 return {filled,right,hard,done:filled&&right&&!hard.length}
}
export const geometry={...G,layout:(t,c)=>G.layout(t,c,derive(t,c)),motorPreview:id=>G.motorPreview(id,true)}
