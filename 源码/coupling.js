import {couplings} from './data.js'

export function couplingSelection(r,two,report=false){
 const ends=[['coup','低速轴与滚筒',r.Tca,two?r.n3:r.n2,[r.c.dL1]]]
 if(two||r.direct)ends.unshift(['coupH','电动机与高速轴',r.TcH,r.n1,[r.motor?.D,r.c.dH1]])
 const fmt=n=>Number(n.toFixed(2))
 return ends.map(([key,label,t,n,ds])=>{
  if(![t,n,...ds].every(x=>Number.isFinite(x)&&x>0))return report?'': '<p>请先完成转速、转矩和轴径计算。</p>'
  const rows=couplings.map(c=>{
   const fail=[]
   if(c.Tn<t)fail.push('转矩不足')
   if(c.n<n)fail.push('转速超限')
   if(ds.some(d=>d<c.d0||d>c.d1))fail.push('孔径不符')
   return {...c,fail:fail.join('、'),chosen:r.c[key]===c.id}
  })
  const selected=rows.find(c=>c.chosen)
  if(report&&!selected)return ''
  const result=selected?selected.id+' · '+(selected.fail||'三项满足'):'待选型'
  return `<section class="coupleEnd"><strong>${label}</strong>
  ${!two&&!r.direct&&Number.isFinite(r.ibReal)?`<p>按带轮实际直径比 ${r.c.d2}/${r.c.d1}＝${Number(r.ibReal.toFixed(4))} 修正，Ⅰ轴转速 ${fmt(r.n1)} r/min，转矩 ${fmt(r.T1)} N·m。</p>`:''}
  <p>计算转矩 ${fmt(t)} N·m，工作转速 ${fmt(n)} r/min，${ds.length===2?'两端轴径':'轴径'} ${ds.join(' / ')} mm。</p>
  <table><thead><tr><th>型号</th><th>公称转矩<br>N·m</th><th>许用转速<br>r/min</th><th>孔径<br>mm</th><th>选型</th></tr></thead><tbody>
  ${rows.filter(c=>!report||c.chosen).map(c=>`<tr class="${c.chosen?'picked':''}"><td>${c.id}</td><td>${c.Tn}</td><td>${c.n}</td><td>${c.d0}～${c.d1}</td><td>${c.fail|| (c.chosen?'已选':`<button type="button" data-cp="${key}" value="${c.id}" aria-label="选用${label}联轴器 ${c.id}">选用</button>`)}</td></tr>`).join('')}
  </tbody></table><p class="${selected?.fail?'no':'yes'}">${result}</p></section>`
 }).join('')
}
