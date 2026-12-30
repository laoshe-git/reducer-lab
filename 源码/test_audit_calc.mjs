// 原审计 01、02、10、13、14。运行 node test_audit_calc.mjs。
import assert from 'node:assert/strict'
import * as A from './calc.js'
import * as B from './calc2.js'
import {groups} from './data.js'
import {couplingSelection} from './coupling.js'

const taskOf=([F,v,D])=>({F,v,D,years:6,hours:2400})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≠ ${b}`)
const update=(K,t,c)=>{
 const r=K.derive(t,c)
 for(const x of K.fields)if(x.kind==='calc')c[x.id]=K.f(r[x.key],x.dec)
 return r
}

// 先只作预分配，选带轮后不重置第 1 步。调整预分配比也不能改变已选实体的校核结果。
{
 const t=taskOf(groups[9]),input={motor:'Y132M-4',ib:'1.8'}
 const plan=update(A,t,input)
 assert(A.stepState(1,t,input).done)
 const c={...A.reference(t),...input,dL1:'35',kC:'10×8',lC:'56',coup:'LX2'}
 const r=update(A,t,c)
 near(r.n1Plan,plan.n1Plan)
 near(r.T1Plan,plan.T1Plan)
 assert(A.stepState(1,t,c).done)
 const n=1440*125/355*25/103
 const power=t.F*t.v/(1000*.96*.99*.99)
 const torque=9550*power/n
 near(r.n2,n)
 near(r.Tca,1.5*torque)
 near(r.spC,2000*torque/(35*4*46))
 assert(A.checks(r).some(x=>x.name==='联轴器转矩'&&x.bad))
 assert(A.checks(r).some(x=>x.name==='联轴器键挤压强度'&&x.bad))
 for(const report of [false,true])assert.match(couplingSelection(r,false,report),/LX2 · 转矩不足/)
 const revised=A.derive(t,{...c,ib:'2.84'})
 for(const key of ['n1','T1','n2','T2','Tca','sH','dLmin','spC','RH','LhH','seH','seL']) near(revised[key],r[key])
 console.log('01　预分配与定型分开。LX2 转矩不足，计算值',r.Tca.toFixed(2),'N·m，键应力',r.spC.toFixed(2),'MPa')
}

for(const i of [0,7]){
 const t=taskOf(groups[i]),c={...A.reference(t),zb:'2',lP:'32'}
 const belt=A.checks(A.derive(t,c)).find(x=>x.name==='V 带根数')
 assert(belt.bad&&belt.msg.includes('额定功率')&&belt.msg.includes('所需功率'))
 assert.equal(belt.sf*1.0001<1,i===7)
 assert.match(belt.msg,i===7?/预计会打滑/:/预计不会打滑/)
 console.log('11　方案 1 第',i+1,'组',belt.msg)
}

for(const [scheme,K] of [[1,A],[2,B]]){
 const t=taskOf(groups[3]),c=K.reference(t)
 for(const id of (scheme===1?['K']:['K','K2'])){
  const key=scheme===1?'sH':id==='K'?'sH_1':'sH_2'
  for(const bad of ['0','-1','NaN',Infinity,NaN,'1e999','',' ']){
   const raw={...c,[id]:bad}
   const r=update(K,t,raw)
   assert(!Number.isFinite(r[key]))
   const st=K.stepState(K.fieldOf[id].step,t,raw)
   assert(!st.done&&st.hard.some(x=>x.field===id))
  }
  for(const input of ['1.1','1.7']){
   const checks=K.checks(K.derive(t,{...c,[id]:input})).filter(x=>x.field===id)
   assert(checks.length&&checks.every(x=>x.lv==='tip'))
  }
 }
 for(const D2 of [7,8,9,10]){
  const ck=K.checks(K.derive(t,{...c,D2})),gap=ck.find(x=>x.name==='端面间隙 Δ₂')
  assert.equal(Boolean(gap.bad),D2<8)
  assert.match(gap.limit,/≥ 8 mm/)
  assert.match(gap.limit,/10～15 mm/)
 }
 console.log('02、14　方案',scheme,'载荷系数、端面间隙边界通过')
 for(const [idx,row] of groups.entries()){
  const t=taskOf(row),c=K.reference(t),r=K.derive(t,c)
  assert(K.steps.every(x=>K.stepState(x.n,t,c).done))
  for(const sign of [1,-1])for(const delta of [0,1e-8]){
   const shifted=K.derive({...t,v:r.vReal/(1+sign*(.05+delta))},c)
   const checks=K.checks(shifted)
   assert.equal(checks.find(x=>x.name==='输送带速度').bad,delta>0)
   if(scheme===2)assert.equal(checks.some(x=>x.name==='实际传动比'&&x.lv==='tip'),delta===0)
  }
  const n=r.motor.n*c.z1/c.z2*(scheme===1?c.d1/c.d2:c.z3/c.z4)
  const T=9550*(t.F*t.v/1000)/(.96*.99*.99)/n
  near(r.n2r,n);near(r.Tca,1.5*T)
  const ck=K.checks(r)
  assert(!ck.some(x=>x.bad&&x.lv!=='tip'))
  const risks=ck.filter(x=>Number.isFinite(x.sf)).sort((a,b)=>a.sf-b.sf)
  assert.equal(risks.filter(x=>x.name.includes('最小直径')).length,scheme+1)
  const first=risks[0]
  // 不借助预测倍率确定首项。固定所有选型，用原校核表达式扫描到首次越限，再核对顺序和倍率。
  const at=k=>K.checks(K.derive({...t,F:t.F*k},c)).filter(x=>x.lv==='warn'&&x.bad)
  let hit
  for(let i=10001;i<=20000;i++){
   const failures=at(i/10000)
   if(failures.length){hit={k:i/10000,failures};break}
  }
  assert(hit?.failures.some(x=>x.name===first.name),`方案${scheme}第${idx+1}组，预计${first.name}，扫描结果${JSON.stringify(hit)}`)
  assert(hit.k>=first.sf-1e-9&&hit.k<=first.sf+.00010001)
  assert.equal(at(first.sf-1e-6).length,0)
  assert(at(first.sf+1e-6).some(x=>x.name===first.name))
  console.log('10　方案',scheme,'第',idx+1,'组',first.name,'预测 / 扫描首次超限',(100*first.sf).toFixed(4)+'%',(100*hit.k).toFixed(2)+'%')
 }
 let total=0
 for(const F of [500,1500,3000,4000,5000])for(const v of [.5,1,1.5,2,2.5,3])for(const D of [150,200,250,300,350,400]){
  const task=taskOf([F,v,D]),ref=K.reference(task)
  K.checks(K.derive(task,ref))
  total++
 }
 console.log('13　方案',scheme,'自定网格参考函数',total,'组无抛错（可行性以校核为准）')
}
