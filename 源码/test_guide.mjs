// 核对设计指导：一、字段名都存在且每项都有归属；二、参考方案落在指导范围内；三、按指导随机取值，统计设计能否通过校核
import * as K1 from './calc.js'
import * as K2 from './calc2.js'
import * as T from './data.js'
import {guide,advice,advise} from './guide.js'
let bad=0,seed=11;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647,fail=(...a)=>{bad++;console.log('失败',...a)}
const verbose=process.argv.includes('-v')
for(const [n,K] of [[1,K1],[2,K2]]){
 const ids=K.fields.map(x=>x.id)
 for(const s of K.steps){const g=guide[n][s.n],a=g.seq.flatMap(x=>x[1]),b=K.stepFields(s.n).map(x=>x.id)
  for(const x of b)if(a.filter(y=>y===x).length!==1)fail(`方案${n} 第${s.n}步 ${x} 在步骤中出现 ${a.filter(y=>y===x).length} 次`);for(const x of a)if(!b.includes(x))fail(`方案${n} 第${s.n}步 多出 ${x}`)}
 for(const [k,a] of Object.entries(advice[n])){if(!ids.includes(k))fail('无此字段',n,k);for(const d of a.dep)if(!ids.includes(d))fail('前提不存在',n,k,d);else if(ids.indexOf(d)>=ids.indexOf(k)&&a.dep.length)fail('前提排在后面',n,k,d)}
 for(const x of K.fields)if(x.kind!=='calc'&&!advice[n][x.id])fail('没有指导',n,x.id)
 const out={};let tot=0
 for(let i=0;i<10;i++){const [F,v,D]=T.groups[i],task={F,v,D,years:6,hours:2400},c=K.reference(task),r=K.derive(task,c)
  for(const x of K.fields)if(x.kind!=='calc'){tot++;if(x.kind==='pick'&&!x.opt.some(q=>String(q.v)===String(c[x.id])))fail('参考值不在下拉选项中',n,i+1,x.id,c[x.id]);const a=advise(n,x.id,r,c,K);if(!a)fail('无建议',n,i+1,x.id);else if(!a[1](c[x.id]))(out[x.id]??=[]).push(`${i+1}组 ${c[x.id]}｜${a[0]}`)}}
 console.log(`方案${n} 参考方案共 ${tot} 项，超出指导范围 ${Object.values(out).flat().length} 项`,Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.length+'次 '+v[0]])))
 // 按指导随机取值
 const N=300,miss={},hist={};let clean=0,hard=0,stuck={}
 for(let t=0;t<N;t++){const [F,v,D]=T.groups[t%10],task={F,v,D,years:6,hours:2400},c={};let dead=null
  for(const x of K.fields){const r=K.derive(task,c)
   if(x.kind==='calc'){const w=r[x.key];c[x.id]=K.f(w,x.dec);continue}
   const a=advise(n,x.id,r,c,K);if(!a){fail('走到此处无建议',n,x.id);dead=x.id;break}
   let o=x.kind==='pick'?x.opt.map(q=>String(q.v)):Array.from({length:3000},(_,j)=>x.id==='a0'?String(j):/^(K|phid|K2|phid2|ib|i1)$/.test(x.id)?(j/10).toFixed(1):String(j)).slice(0,x.id==='a0'?1500:/^(K|phid|K2|phid2|ib|i1)$/.test(x.id)?120:400)
   o=o.filter(q=>a[1](q));if(/^z[24]$/.test(x.id)){const zs=+c[x.id==='z2'?'z1':'z3'];o=o.filter(q=>K1.gcd(+q,zs)===1)}
   if(!o.length){dead=x.id;break}
   c[x.id]=o[floor(rnd()*o.length)]}
  if(dead){stuck[dead]=(stuck[dead]||0)+1;continue}
  const ck=K.checks(K.derive(task,c)).filter(x=>x.bad&&x.lv!=='tip');if(ck.some(x=>x.lv==='hard'))hard++;if(!ck.length)clean++;for(const x of ck){const k=x.step+' '+x.lv+' '+x.name;miss[k]=(miss[k]||0)+1}}
 console.log(`方案${n} 按指导随机取值 ${N} 次，一次通过 ${clean}，无法装配 ${hard}，中途需返回修改`,stuck);console.log(' 未通过项目',Object.fromEntries(Object.entries(miss).sort((a,b)=>b[1]-a[1])))
}
function floor(x){return Math.floor(x)}
console.log(bad?`共 ${bad} 处错误`:'设计指导核对通过');process.exit(bad?1:0)
