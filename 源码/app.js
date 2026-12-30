import {evalExpr} from './expression.js'
import {couplingSelection} from './coupling.js'
import {createProgress} from './progress.js'
import {shaftPlots} from "./shaftPlots.js"
import {groups,eligible,assist} from './study.js'
import {moments} from './moments.js'
import Module from 'manifold-3d'
import wasm from 'manifold-3d/manifold.wasm'
import * as T from './data.js'
import * as K1 from './calc.js'
import * as G1 from './geo.js'
import * as Y1 from './assembly.js'
import * as K2 from './calc2.js'
import * as G2 from './geo2.js'
import * as Y2 from './assembly2.js'
import {create} from './view.js'
import {guide,advise,flow} from './guide.js'
import {zip,stl} from './export.js'
import * as K3 from './direct.js'
import * as Y3 from './assemblyDirect.js'
// 三种传动方案接口相同，K 计算、G 几何、Y 装配、X 界面配置随所选方案切换
const schemes={3:[K3,K3.geometry,Y3],1:[K1,G1,Y1],2:[K2,G2,Y2]}
let K,G,Y,X;const useScheme=n=>{[K,G,Y]=schemes[n]||schemes[1];X=Y.ui;let b=document.querySelector('[data-view=front]');if(b)b.textContent=X.front}
useScheme(3)
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],f=K1.f
const esc=s=>String(s??'').replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]))
const rich=s=>esc(s).replace(/\{Ⅰ\}/g,'{I}').replace(/\{Ⅱ\}/g,'{II}').replace(/\{Ⅲ\}/g,'{III}').replace(/_\{([^}]+)\}/g,'<sub>$1</sub>')
// 随方案分别保存的进度
const slice=()=>({raw:{...K.defaults},drafts:{},attempts:[],assisted:{},seen:{},tries:{},demo:false,built:null,sig:null,clash:null,rev:0,done:[],err:0,log:[],once:false,test:null,load:null,sum:''})
const fresh=()=>({v:1,assemblyVersion:2,gd:true,adv:true,name:'',grp:4,task:taskOf(4),taskDrafts:{},scheme:3,other:{},...slice()})
const taskOf=n=>({F:T.groups[n-1][0],v:T.groups[n-1][1],D:T.groups[n-1][2],years:6,hours:2400})
let S=fresh()
const progress=createProgress({schemes,dialog,toast,get:()=>S})
S={...S,...progress.restored}
useScheme(S.scheme)
const {save,flushSave}=progress
let tab='design',step=1,V3=null,model=null,preview=null,sel=null,partSel=null,thumbs={},run=null
let toastT;function toast(m,k=''){let e=$('#toast');if(innerWidth<=900&&tab!=='report')$('#studio').append(e);else document.body.append(e);e.innerHTML=rich(m);e.className='on '+k;clearTimeout(toastT);toastT=setTimeout(()=>e.className='',k==='bad'?6500:4200)}
function setScheme(n){if(n===S.scheme)return;const old={grp:S.grp,task:S.task,taskDrafts:S.taskDrafts}
 for(let k in slice())old[k]=S[k]
 S.other[S.scheme]=old;S.scheme=n;useScheme(n)
 // 新方案沿用首次切换时的工况，之后各自保留题号、工况和草稿。
 Object.assign(S,slice(),{task:{...S.task},taskDrafts:{...S.taskDrafts}},S.other[n]);delete S.other[n]
 G.free(model?.parts);model=null;thumbs={};sel=partSel=null;run=null;asmStage=1;V3?.clear();if(V3)V3.g=null;pvKey='';step=1;save();go('design');toast(`已切换到${X.name}。题号、工况和设计进度按方案分别保存。`)}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const picks=raw=>Object.fromEntries(K.fields.filter(x=>x.kind!=='calc').map(x=>[x.id,String(raw[x.id]??'')]))
const taskLimits={F:[500,5000],v:[.5,3],D:[150,400]}
const invalidTask=()=>!S.grp&&Object.keys(S.taskDrafts||{}).length>0
const states=()=>K.steps.map(s=>{
 const st=K.stepState(s.n,S.task,S.raw)
 if(s.n===1&&invalidTask())st.done=false
 return st
})
const designDone=()=>states().every(x=>x.done)
const equalMap=(a={},b={})=>Object.keys({...a,...b}).every(k=>a[k]===b[k])
const sameInputs=()=>S.built&&equalMap(S.built.task,S.task)&&same(picks(S.built.raw),picks(S.raw))
function revisions(){
 const b=S.built
 if(!b)return []
 const diff=[]
 if(b.version!==2)diff.push('旧版计算规则')
 if(b.grp!==S.grp||!equalMap(b.task,S.task)||invalidTask())diff.push('题目数据')
 if(!same(picks(b.raw),picks(S.raw)))diff.push('选型与尺寸')
 if(K.fields.some(x=>x.kind==='calc'&&b.raw[x.id]!==S.raw[x.id])||!equalMap(b.drafts,S.drafts))diff.push('计算与算式')
 if(!equalMap(b.assisted,S.assisted))diff.push('辅助标记')
 if(!equalMap(b.tries,S.tries))diff.push('校核记录')
 return diff
}
const stale=()=>revisions().length>0
const allDone=()=>Y.steps.every(s=>S.done.includes(s.id))
const stageOf=()=>Y.stages.find(s=>Y.steps.some(x=>x.st===s.id&&!S.done.includes(x.id)))?.id||6

// ───────── 设计
function studyForm(lock){
 const sections=groups(S.scheme,step,guide)
 if(!sections)return K.stepFields(step).map(x=>fieldRow(x,lock)).join('')
 return sections.map(([name,ids],i)=>`<details class="study" open><summary>${i+1}　${name}<small></small></summary>${ids.map(id=>fieldRow(K.fieldOf[id],lock)).join('')}</details>`).join('')
}
function assistStep(){
 if(!states().slice(0,step-1).every(x=>x.done))return
 let ids=assist(K,S,step)
 for(let id of ids){delete S.drafts[id];$('#f-'+id).value=S.raw[id]}
 save();refreshDesign()
 $('#stepmsg').className='';$('#stepmsg').textContent=''
 toast(ids.length?'已辅助计算 '+ids.length+' 项，说明书将标注来源。':'没有可更新的辅助项。请先补齐相关选型和尺寸。')
}
function designPanel(){
 let st=states(),lock=step>1&&!st.slice(0,step-1).every(x=>x.done),s=K.steps[step-1]
 $('#panel').innerHTML=`<div class="stepper" role="tablist">${K.steps.map((x,i)=>`<button role="tab" aria-selected="${x.n===step}" class="${x.n===step?'on':''} ${st[i].done?'ok':''}" data-step="${x.n}"><b>${st[i].done?'✓':x.n}</b><span>${x.name}</span></button>`).join('')}</div>
 ${step===1?taskBox():''}
 <h2>${step}　${s.name}</h2><p class="lead">${s.lead}</p>
 ${guideBox()}
 <div class="row tight"><button data-act="tables">查表</button><span class="mut">计算项可直接输入算式，例如 2000*1.5/1000</span></div>
 ${lock?`<div class="note warn">第 ${st.findIndex(x=>!x.done)+1} 步尚未完成，本步计算需要用到其结果。</div>`:''}
 ${K.stepFields(step).some(eligible)?`<div class="row tight"><button data-act="assist" ${lock?'disabled':''}>辅助计算本步</button><span class="mut">仅补空白或更新辅助项，保留手填值。说明书会标注。</span></div>`:''}
 <form id="form" autocomplete="off">${studyForm(lock)}</form>
 ${step===6?'<section id="coupleFinal"><h2>联轴器最终选型</h2><p class="mut">按计算转矩、工作转速和轴径复核第 4 步初选的弹性柱销联轴器。改选后，第 4 步的型号同步更新。</p><div id="cpOptions"></div></section>':''}
 <div class="row"><button class="main" data-act="check" ${lock?'disabled':''}>校核本步</button>${step<6?`<button data-act="next" id="nextStep">下一步</button>`:`<button data-act="make" id="makeBtn">生成零件</button>`}</div>
 <div id="stepmsg" role="status"></div><h3 class="chk">校核结果</h3><div id="checks"></div>`
 refreshDesign()}
function taskMessage(){
 const note=$('#taskMessage')
 if(!note)return
 const issues=[]
 for(const t of $$('[data-task]')){
  let k=t.dataset.task,bad=!S.grp&&Object.hasOwn(S.taskDrafts,k)
  t.classList.toggle('err',bad);t.setAttribute('aria-invalid',String(bad))
  if(bad)issues.push(k+' 请填 '+taskLimits[k].join('～')+'，当前计算仍用 '+S.task[k]+'。')
 }
 if(!issues.length&&!S.grp){
  const status=referenceStatus()
  if(!status.ok)issues.push(status.message)
 }
 note.textContent=issues.join(' ');note.hidden=!issues.length
}
let referenceCache
function referenceStatus(){
 const key=JSON.stringify([S.scheme,S.task])
 if(referenceCache?.key===key)return referenceCache
 let ref
 try{
  ref=K.reference(S.task)
  const problems=K.checks(K.derive(S.task,ref)).filter(x=>x.bad&&x.lv!=='tip')
  const invalid=K.fields.some(x=>x.kind==='pick'&&!x.opt.some(o=>String(o.v)===String(ref[x.id])))
  const message=invalid?'部分规格超出教学数据表，请调整工况或手动选型。':problems.length?'参考方案存在限制（'+problems.slice(0,2).map(x=>x.name).join('、')+'）。可调整参数或手动选型。':''
  return referenceCache={key,ref:invalid?null:ref,ok:!message,message}
 }catch{
  return referenceCache={key,ref:null,ok:false,message:'该工况超出自动选型范围，无法配齐参考规格。可减小拉力或滚筒直径，或按手册自行选型。'}
 }
}
const taskBox=()=>`<section class="task"><h3>设计任务</h3><label class="sch">传动方案<select id="sch">${[3,2,1].map(n=>`<option value="${n}" ${+n===S.scheme?'selected':''}>${['','拓展实训 · V 带＋一级齿轮','主课二 · 二级直联','主课一 · 一级直联'][n]}</option>`).join('')}</select></label><p>带式输送机传动装置。${X.brief}单向运转，轻微冲击，单班制，带速允许误差 ±5%。</p>
 <div class="grid3"><label>题目组号<select id="grp">${T.groups.map((g,i)=>`<option value="${i+1}" ${S.grp===i+1?'selected':''}>第 ${i+1} 组</option>`).join('')}<option value="0" ${S.grp===0?'selected':''}>自定数据</option></select></label>
 <label class="wide">姓名或小组<input id="who" value="${esc(S.name)}" maxlength="30"></label></div><p>组号决定下方三项数据，按方案分别保存。姓名或小组用于三种方案的署名。</p>
 <div class="grid3">${[['F','带的拉力 F/N'],['v','带速 v/(m/s)'],['D','滚筒直径 D/mm']].map(([k,t])=>`<label>${t}<input data-task="${k}" aria-describedby="taskMessage" inputmode="decimal" value="${esc(S.taskDrafts[k]??S.task[k])}" ${S.grp?'disabled':''}></label>`).join('')}</div><p id="taskMessage" class="note warn" role="status" hidden></p></section>`
function fieldRow(x,lock){let v=S.drafts[x.id]??S.raw[x.id]??'',dis=lock?'disabled':''
 let ctl=x.kind==='pick'?`<select id="f-${x.id}" data-f="${x.id}" aria-describedby="hint-${x.id} help-${x.id}" ${dis}><option value=""></option>${x.opt.map(o=>`<option value="${esc(o.v)}" ${String(o.v)===String(v)?'selected':''}>${esc(o.t)}</option>`).join('')}</select>`:`<input id="f-${x.id}" data-f="${x.id}" aria-describedby="hint-${x.id} help-${x.id}" inputmode="decimal" value="${esc(v)}" ${dis}>`
 return `<div class="field ${x.kind}" id="r-${x.id}"><label for="f-${x.id}">${rich(x.label)}${eligible(x)?'<small class="autoTag"></small>':''}</label><div class="ctl">${ctl}<i>${x.unit||''}</i><b class="st"></b></div><div class="hint" id="hint-${x.id}">${rich(x.kind==='calc'?x.form:x.note||'')}</div><div class="adv"></div><div class="help" id="help-${x.id}"></div></div>`}
// 设计指导。步骤随填写自动打勾，取值范围由学生已经算对的结果推出
const link=t=>rich(t).replace(/第 (\d) 步/g,(m,n)=>+n===step?m:`<button type="button" class="lnk" data-goto="${n}">${m}</button>`)
const filled=(x,r)=>{let v=S.raw[x.id];return v!==undefined&&v!==''&&(x.kind!=='calc'||(S.seen[x.id]&&K.calcOK(x,r,S.raw)))}
function guideBox(){let g=guide[S.scheme][step];return `<details class="guide" id="guide" ${S.gd?'open':''}><summary>设计指导</summary><p>${link(g.goal)}</p><ol>${g.seq.map(([t],i)=>`<li data-gi="${i}"><b></b><span>${rich(t)}</span></li>`).join('')}</ol>
 <details class="fix"><summary>校核不满足要求时的修改方法</summary><dl>${g.fix.map(([a,b])=>`<dt>${rich(a)}</dt><dd>${link(b)}</dd>`).join('')}</dl></details>
 <div class="row tight"><button type="button" data-act="flow">一般设计步骤</button><label class="inl"><input type="checkbox" id="advOn" ${S.adv?'checked':''}>显示各项取值范围</label></div></details>`}
function refreshGuide(r){let g=guide[S.scheme][step],now=false
 g.seq.forEach(([,ids],i)=>{let li=$(`#guide [data-gi="${i}"]`);if(!li)return;let ok=ids.every(k=>filled(K.fieldOf[k],r)),cur=!ok&&!now;if(cur)now=true;li.className=ok?'ok':cur?'cur':'';li.querySelector('b').textContent=ok?'✓':i+1})
 for(let x of K.stepFields(step)){let el=$('#r-'+x.id+' .adv');if(el)el.innerHTML=S.adv&&x.kind!=='calc'?rich(advise(S.scheme,x.id,r,S.raw,K)?.[0]||''):''}}
function flowBox(){let w=flow,at=p=>typeof p==='number'?`<button class="lnk" data-goto="${p}">第 ${p} 步</button>`:p
 dialog('一般设计步骤　'+X.name,`<div class="scroll"><table class="flow"><thead><tr><th>设计步骤</th><th>主要内容</th><th>平台中的位置</th></tr></thead><tbody>${w.steps[S.scheme].map(([a,b,p],i)=>`<tr><td class="n">${i+1}　${a}</td><td>${rich(b)}</td><td class="n">${[].concat(p).map(at).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
 <h3>设计时应注意</h3><ol class="fl">${w.method.map(x=>`<li>${x}</li>`).join('')}</ol>
 <h3>修改一个参数会影响哪些尺寸</h3><div class="scroll"><table><thead><tr><th>修改的参数</th><th>受影响的内容</th></tr></thead><tbody>${w.effect[S.scheme].map(([a,b])=>`<tr><td class="n">${rich(a)}</td><td>${rich(b)}</td></tr>`).join('')}</tbody></table></div>
 <p class="mut">各项取值范围按常用设计公式和设计手册的推荐值给出，供初选参考。同一任务可以有不同的合格方案。</p>`)}
function refreshDesign(){
 if(tab!=='design')return
 taskMessage()
 let r=K.derive(S.task,S.raw),st=states(),checks=K.checks(r)
 for(let x of K.stepFields(step)){let el=$('#r-'+x.id);if(!el)continue;let v=S.raw[x.id];el.classList.remove('good','bad');let help=''
  if(x.kind==='calc'&&S.seen[x.id]&&v!==undefined&&v!==''){let ok=K.calcOK(x,r,S.raw);el.classList.add(ok?'good':'bad');if(!ok){let n=S.tries[x.id]||0;help=!Number.isFinite(r[x.key])?'前面的参数尚未填写完整。':n>=2?'代入 '+x.sub(r):n>=1?'计算结果有误，请检查单位和代入数值。':'前面的参数已修改，此项需重新计算。'}}
  const error=checks.find(c=>c.bad&&c.lv==='hard'&&c.field===x.id)
  if(error)help=error.msg
  if(S.drafts[x.id]?.trim()&&v==='')help='算式尚未完成，已保存草稿。请补全后再校核。'
  if(help)el.classList.add('bad')
  $('#f-'+x.id).setAttribute('aria-invalid',String(!!help))
  el.querySelector('.help').innerHTML=rich(help)}
 $$('.stepper button').forEach((b,i)=>{b.classList.toggle('ok',st[i].done);b.querySelector('b').textContent=st[i].done?'✓':i+1})
 let ck=checks.filter(x=>x.step===step),bad=ck.filter(x=>x.bad),ok=ck.filter(x=>!x.bad&&x.lv!=='tip')
 let icon={hard:'无法装配',warn:'不满足要求',tip:'建议'}
 $('#checks').innerHTML=(bad.length?bad.map(x=>`<div class="ck ${x.lv}"><b>${icon[x.lv]}</b><div><strong>${rich(x.name)}</strong>${x.val?`<em>${rich(x.val)}　要求 ${rich(x.limit)}</em>`:''}<p>${rich(x.msg)}${x.lv!=='tip'&&K.fixStep(x)<step?` <button type="button" class="lnk" data-goto="${K.fixStep(x)}">返回第 ${K.fixStep(x)} 步</button>`:''}</p></div></div>`).join(''):'')+(ok.length?`<div class="ck pass"><b>满足要求</b><div>${ok.map(x=>`<span>${rich(x.name)}　<em>${x.val}</em></span>`).join('')}</div></div>`:'')||'<p class="mut">填写后显示强度、寿命和结构尺寸的校核结果。</p>'
 for(let el of $$('.study')){
  const ids=[...el.querySelectorAll('[data-f]')].map(t=>t.dataset.f)
  el.querySelector('summary small').textContent=ids.filter(id=>S.raw[id]!=null&&S.raw[id]!=='').length+' / '+ids.length+' 已填'
  for(let id of ids){const a=$('#r-'+id+' .autoTag');if(a)a.textContent=S.assisted?.[id]?'辅助计算':'可辅助'}
 }
 refreshGuide(r)
 if(step===6)$('#cpOptions').innerHTML=st.slice(0,5).every(x=>x.done)?couplingSelection(r,S.scheme===2):'<button type="button" data-goto="4">返回第 4 步检查轴径与联轴器</button>'
 let nx=$('#nextStep');if(nx)nx.disabled=!st[step-1].done
 let mk=$('#makeBtn');if(mk){mk.disabled=!st.every(x=>x.done);mk.textContent=stale()?(sameInputs()&&S.built.version===2?'更新说明书':'重新生成零件'):S.built?'查看已生成零件':'生成零件';mk.classList.toggle('main',st.every(x=>x.done))}
 tabsState();schedulePreview()}
function focusField(el){
 if(!el)return
 const details=el.closest('details')
 if(details)details.open=true
 el.focus({preventScroll:true})
 el.scrollIntoView({block:'center'})
}
function checkStep(){
 if(invalidTask()){if(step!==1){step=1;designPanel()}focusField($('[data-task].err'));return}
 let r=K.derive(S.task,S.raw),miss=0,wrong=0
 for(let x of K.stepFields(step)){let v=S.raw[x.id];if(v===undefined||v===''){miss++;continue}if(x.kind==='calc'){S.seen[x.id]=1;if(!K.calcOK(x,r,S.raw)){wrong++;S.tries[x.id]=(S.tries[x.id]||0)+1}else S.tries[x.id]??=0}}
 save();refreshDesign();let st=K.stepState(step,S.task,S.raw),w=K.checks(r).filter(x=>x.step===step&&x.lv==='warn'&&x.bad)
 let m=$('#stepmsg');m.className='note '+(st.done?(w.length?'warn':'good'):'warn')
 m.innerHTML=miss?`还有 ${miss} 项未填写。`+(wrong?`另有 ${wrong} 项计算有误，已标出。`:''):wrong?`${wrong} 项计算有误，已标出。`:st.hard.length?'计算正确，但零件无法装配。请先修改下方标有“无法装配”的项目。':w.length?`计算正确，但有 ${w.length} 项不满足设计要求。可以立即修改，也可以先生成零件，在试车中观察结果。`:'本步校核合格。'
 for(let el of $$('.study'))if(el.querySelector('.bad')||[...el.querySelectorAll('[data-f]')].some(t=>!t.value))el.open=true
 const cause=st.hard.find(x=>x.field)
 if(cause)m.textContent='请先修正'+cause.name+'。'+cause.msg
 for(const el of $$('#form [data-f]'))if(!el.value.trim()){
  el.setAttribute('aria-invalid','true')
  const row=el.closest('.field')
  if(row){row.classList.add('bad');row.querySelector('.help').textContent='请填写这一项。'}
 }
 const invalid=(cause&&$('#f-'+cause.field))||$('#form [aria-invalid=true]')
 if(invalid)focusField(invalid)
 else if(miss)focusField($$('#form [data-f]').find(t=>!t.value.trim()))
 else if(st.hard.length){$('#checks').tabIndex=-1;focusField($('#checks'))}
}
let pvT,pvKey='';function schedulePreview(){clearTimeout(pvT);pvT=setTimeout(()=>{try{drawPreview()}catch(e){console.warn(e);cap('尺寸不协调，无法生成模型。')}},180)}
const cap=s=>{$('#caption').innerHTML=rich(s);$('#caption').hidden=!s}
$('#beginCalc').onclick=()=>{
 if(step!==1){step=1;designPanel()}
 const input=$('#f-Pw')
 for(let el=input.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true
 input.focus({preventScroll:true})
 input.scrollIntoView({block:'center'})
}
function intro(on){
 if($('#intro').hidden===!on)return
 $('#intro').hidden=!on
 V3?.size()
}
function sample(){
 const key='sample-'+S.scheme
 if(pvKey===key)return
 cap('');labels([]);intro(true)
 $('#sampleName').textContent=S.scheme===2?'二级展开式直齿轮减速器':'一级直齿轮减速器'
 // 固定示例工况，避免示例随学生输入变化或写入设计进度。
 const task=taskOf(4),g=G.layout(task,K.reference(task)),ids=X.showAt[6].filter(id=>id!=='pulley2')
 const parts=G.build(g,new Set(ids))
 V3.offsets={};V3.tint()
 try{V3.load(g,parts)}finally{G.free(parts)}
 V3.show(ids);V3.ghostCover(true);V3.spin(0)
 V3.view(ids,[-.6,-1,1.05],{now:true,mx:10,pad:1.03})
 pvKey=key
}
function drawPreview(){
 if(tab!=='design'||!V3)return
 let need=X.need,showAt=X.showAt,have=n=>need[n].every(k=>S.raw[k]!==undefined&&S.raw[k]!==''),n=step;while(n>0&&!have(n))n--
 if(!n)return sample()
 if(!$('#intro').hidden){intro(false);V3.clear();pvKey=''}
 if(n===1){
  const id=S.raw.motor,key='motor-'+id
  if(pvKey!==key){
   const {g,parts}=G.motorPreview(id)
   V3.offsets={};V3.tint()
   try{V3.load(g,parts)}finally{G.free(parts)}
   V3.show(['motor']);V3.spin(0);V3.view(['motor'],X.stepView[1],{now:true});pvKey=key;labels([])
  }
  cap(step===1?X.caps[1]:'正在显示电动机，填完本步选型后更新。');return
 }
 // 分步预览只用参考值补齐尚未选定的尺寸，生成零件始终使用学生数据。
 let ref=referenceStatus().ref||K.reference(taskOf(4)),m={...ref};for(let x of K.fields)if(x.kind!=='calc'&&x.step<=step&&S.raw[x.id])m[x.id]=S.raw[x.id]
 for(let [b,d] of X.autoBrg)if(!S.raw[b]&&S.raw[d]&&step>=4)m[b]=T.bearings.find(b=>b.d==S.raw[d])?.id
 let k=n+JSON.stringify([S.task,picks(m)])
 if(k===pvKey)return
 let bad=K.checks(K.derive(S.task,m)).filter(x=>x.lv==='hard'&&x.bad&&x.step<=n),hit=bad.filter(x=>x.draw);bad=bad.filter(x=>!x.draw)
 if(bad.length){pvKey='';cap('预览未更新。'+bad[0].msg);return}
 let g=G.layout(S.task,m),ids=n===6?[...showAt[n],"coupling",...(S.scheme!==1?["couplingH"]:[])]:showAt[n],parts=G.build(g,new Set(ids)),first=!pvKey.startsWith(String(n))
 V3.offsets={};try{V3.load(g,parts)}finally{G.free(parts)}V3.show(ids);V3.ghostCover(n>=5);V3.spin(0);pvKey=k
 V3.view(ids,X.stepView[n],{now:first});labels([]);V3.tint(Object.fromEntries(hit.flatMap(x=>x.draw).map(k=>[k,0xd6341a])));if(hit.length)return cap('红色的两个零件发生干涉。'+hit[0].name+'。');cap(n<step?`显示的是第 ${n} 步的结果。填完本步的选择后更新。`:X.caps[n])}
function tablesBox(){
 const tb=(h,rows,t)=>`<h3>${t}</h3><div class="scroll"><table><thead><tr>${h.map(x=>`<th>${rich(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${rich(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
 let h={1:()=>tb(['型号','功率/kW','满载转速','中心高 H','轴径 D','轴伸 E'],T.motors.map(m=>[m.id,m.P,m.n,m.H,m.D,m.E]),'Y 系列三相异步电动机')+tb(['环节','效率'],Object.entries(T.eff),'效率取值'),
  belt:()=>tb(['n/(r/min)',...T.beltD1.map(d=>'d_{1}='+d),'ΔP_{0}'],T.P0n.map((n,i)=>[n,...T.P0[i],T.dP0[i]]),'A 型单根功率 P_{0}/kW'.replace('_{0}','₀'))+tb(['α_{1}',...T.Kalpha.map(x=>x[0]+'°')],[['K_{α}',...T.Kalpha.map(x=>x[1])]],'包角系数')+tb(['L_{d}/mm',...T.KL.map(x=>x[0])],[['K_{L}',...T.KL.map(x=>x[1])]],'带长系数')+'<p class="mut">中间值用线性插值。大带轮标准直径 '+T.beltD2.join('、')+' mm。</p>',
  gear:()=>tb(['材料','硬度/HBW','σ_{Hlim}','σ_{FE}'],Object.values(T.gearMats).map(m=>[m.name,m.hb,m.sH,m.sF]),'齿轮材料 / MPa')+tb(['z',...T.YZ],[['Y_{Fa}',...T.YFa],['Y_{Sa}',...T.YSa]],'齿形系数和应力修正系数')+'<p class="mut">S_H=1.1，S_F=1.25。模数第一系列 '+T.modules.join('、')+' mm，第二系列 '+T.modules2.join('、')+' mm。</p>',
  4:()=>tb(['型号','d','D','B','C/kN','C_{0}/kN'],T.bearings.map(b=>[b.id,b.d,b.D,b.B,b.C,b.C0]),'深沟球轴承')+tb(['型号','T_{n}/N·m','[n]','孔径','外径 D','毂径'],T.couplings.map(c=>[c.id,c.Tn,c.n,c.d0+'～'+c.d1,c.D,c.Dh]),'弹性柱销联轴器')+tb(['轴孔直径','毂长（J 型）'],[['20～24',38],['25～28',44],['30～38',60],['40～56',84]],'半联轴器毂长 / mm'),
  5:()=>tb(['螺栓','C_{1}','C_{2}'],Object.entries(T.boltC).map(([k,v])=>['M'+k,...v]),'扳手空间 / mm'),
  6:()=>tb(['轴径 d','b×h','t_{1}','t_{2}'],T.keys.map(k=>[`>${k.lo}～${k.hi}`,k.id,k.t1,k.t2]),'普通平键')+tb(['轮毂材料','轻微冲击 [σ_{p}]/MPa'],[['钢','100～120'],['铸铁','50～60']],'许用挤压应力')+tb(['轴的材料','[σ_{−1b}]/MPa'],[['45 正火',55],['45 调质',60],['40Cr 调质',70]],'弯扭合成许用应力')+'<p class="mut">键长系列 '+T.keyL.join('、')+' mm。</p>'}[S.scheme===3&&step===2?4:step===X.beltStep?'belt':X.gearSteps.includes(step)?'gear':step]()
 dialog('设计数据　'+K.steps[step-1].name,h+'<p class="mut">数据为教学用摘录，只列出常用规格。正式设计须查现行标准和产品样本。</p>')}
function dialog(t,h,cls=''){let d=$('#dlg');d.className=cls;d.innerHTML=`<div class="dh"><h2>${t}</h2><button data-act="close" aria-label="关闭">✕</button></div><div class="db">${h}</div>`;if(!d.open)d.showModal()}

// ───────── 生成
const sig=(parts)=>{let o={};for(let p of parts){let b=p.solid.boundingBox();o[p.item]=(o[p.item]||'')+p.solid.volume().toFixed(0)+[0,1,2].map(i=>(b.max[i]-b.min[i]).toFixed(1)).join()}return o}
function makeAll(){
 if(!designDone()||!progress.canReplace())return
 const old=S.built
 if(old&&!stale()){go('parts');toast('设计未变化，已保留装配和试车记录。');return}
 const b={version:2,grp:S.grp,task:{...S.task},raw:{...S.raw},assisted:{...S.assisted},tries:{...S.tries},drafts:{...S.drafts},demo:S.demo}
 if(old?.version===2&&sameInputs()){
  S.built=b;save();go('parts');toast('已更新计算记录，装配和试车结果保持不变。');return
 }
 let parts
 try{
  const g=G.layout(b.task,b.raw)
  parts=G.build(g)
  const n=sig(parts),ch=old?Object.keys(n).filter(k=>S.sig?.[k]!==n[k]):[]
  const clash=G.clash(parts).map(x=>[x.a,x.b,x.v])
  if(old){
   const why=ch.length?ch.length+' 个零件的形状或尺寸改变。':'几何尺寸相同，但选型、工况或计算规则已改变。'
   if(!confirm(why+'将建立新版本，原有 '+S.done.length+' 步装配、错误记录和试车结果将归档，新版需重新装配。确认继续？'))return
   if(!progress.canReplace())return
   const previous={...S,task:old.task,grp:old.grp??(T.groups.findIndex(([F,v,D])=>old.task.F===F&&old.task.v===v&&old.task.D===D)+1),taskDrafts:{},raw:old.raw,tries:old.tries??S.tries,assisted:old.assisted??{},drafts:old.drafts??{},demo:S.demo||old.demo||false}
   if(!progress.archive('重生成前 · '+X.name+' 第'+S.rev+'版',previous)){
    down(JSON.stringify(previous),'重生成前备份_'+Date.now()+'.json','application/json')
    if(!confirm('本机无法存入历史副本，已请求下载备份。确认文件已保存后再继续。'))return
   }
  }
  G.free(model?.parts);model={g,parts};parts=null
  Object.assign(S,{built:b,sig:n,done:[],err:0,log:[],test:null,load:null,attempts:[],rev:(S.rev||0)+1,clash})
  thumbs={};save();flushSave();pvKey=''
  go('parts')
  if(old)dialog('受本次修改影响的零件',ch.length?`<p>${ch.length} 个零件的形状或尺寸发生变化，其余 ${Object.keys(n).length-ch.length} 个不变。</p><p class="chips">${ch.map(k=>`<span>${Y.partName[k]}</span>`).join('')}</p><p class="mut">请说明这些零件变化的原因。重新装配后再试车。</p>`:'<p>零件形状没有变化。请按新的工况、选型和规则重新验证。</p>')
 }catch(e){console.warn(e);toast('零件生成未完成，请检查尺寸与规格。','bad')}
 finally{if(parts)G.free(parts)}
}
function ensureModel(){if(!S.built)return false;if(!model){let g=G.layout(S.built.task,S.built.raw);model={g,parts:G.build(g)};S.clash=G.clash(model.parts).map(x=>[x.a,x.b,x.v])}
 if(V3&&V3.g!==model.g){V3.offsets={};V3.load(model.g,model.parts);pvKey=''}return true}
const thumb=(ids)=>{let k=ids.join();return thumbs[k]??=V3?V3.thumb(ids):''}

// ───────── 零件
const rho={cast:7.2e-6,cap:7.2e-6,pulley:7.2e-6,rubber:1.25e-6,cbelt:1.25e-6,felt:.4e-6,gasket:1.2e-6,nylon:1.15e-6,glass:1.2e-6,oil:.9e-6}
const mass=id=>model.parts.filter(p=>p.item===id).reduce((s,p)=>s+p.solid.volume()*(rho[p.mat]||7.85e-6),0)
const reducerIds=()=>[...Y.stepOf.box.geo].filter(x=>x!=='foot')
function bomRow(id){let s=Y.steps.find(x=>x.geo.length===1&&x.geo[0]===id),g=model.g,c=g.c
 let x={base:[`中心高 ${g.H} 壁厚 ${c.delta}`,1,'HT200'],cover:[`壁厚 ${c.delta}`,1,'HT200'],frame:['型钢焊接',1,'Q235'],stand:[`滚筒中心距 ${g.Lcv}`,1,'Q235'],bin:['',1,'Q235'],foot:[`M${c.bf}`,4,'8.8 级'],...X.rows(g)}[id]
 let [spec,qty,mat,std]=x||[Y.val(s.spec,g),Y.val(s.qty,g),Y.val(s.mat,g)||'',s.std||''];if(T.gearMats[mat])mat=T.gearMats[mat].name;return {id,name:Y.partName[id],spec,qty,mat,std:std||''}}
const bomIds=()=>X.bom
function partsPanel(){
 let g=model.g;$('#panel').innerHTML=`<h2>减速器零件</h2><p class="lead">零件按设计计算结果生成。选择零件，可查看其规格和相关设计参数。</p>
 <div class="row tight"><button data-ps="">整机</button><button data-ps="reducer">减速器</button><button data-act="clash">干涉检查</button><button data-act="stl">导出三维文件</button></div><div id="partinfo"></div>
 <div class="cards">${bomIds().map(id=>{let b=bomRow(id);return `<button class="card" data-ps="${id}"><img alt="" src="${thumb([id])}"><b>${b.name}</b><small>${esc(b.spec)}</small></button>`}).join('')}</div>
 <div class="row sticky"><button class="main" data-act="toAsm">进入装配</button></div>`;selectPart(partSel??'reducer',true)}
function selectPart(id,now){partSel=id;let ids=id===''?Object.keys(V3.items):id==='reducer'?reducerIds():[id];V3.tint();V3.ghostCover(id==='reducer');V3.show(id===''?ids.filter(x=>x!=='guard'):ids);V3.view(ids,undefined,{now});$$('[data-ps]').forEach(b=>b.classList.toggle('on',b.dataset.ps===id))
 let el=$('#partinfo');if(!el)return;if(!Y.partName[id]){let w=(id?reducerIds():Object.keys(V3.items).filter(x=>x!=='motor')).filter(x=>x!=='oil').reduce((s,x)=>s+mass(x),0),b=V3.box(ids),z=b.max.clone().sub(b.min);el.innerHTML=`<div class="info"><b>${id?'减速器':'整机'}</b><p>外形 ${f(z.x,0)}×${f(z.y,0)}×${f(z.z,0)} mm，质量约 ${f(w,0)} kg${id?'':'（不含电动机）'}。</p></div>`;cap(id?'减速器总成，箱盖已透明':'带式输送机整机');return}
 let b=bomRow(id),d=(X.driven[id]||[]).filter(k=>K.fieldOf[k]);el.innerHTML=`<div class="info"><b>${b.name}</b><p>${esc(b.spec)}　${b.mat}　×${b.qty}${id==='motor'?'':'　共约 '+f(mass(id),mass(id)<1?2:1)+' kg'}</p>${d.length?`<p class="mut">相关设计参数</p><p class="chips">${d.map(k=>{let x=K.fieldOf[k];return `<span>${rich(x.label)} <b>${esc(S.built.raw[k])}</b></span>`}).join('')}</p>`:'<p class="mut">标准件或固定结构，尺寸不随设计参数变化。</p>'}</div>`;cap(b.name)}
function runClash(){let c=G.clash(model.parts);V3.tint(Object.fromEntries(c.flatMap(x=>[[x.a,0xd6341a],[x.b,0xd6341a]])))
 $('#partinfo').innerHTML=c.length?`<div class="info badb"><b>发现 ${c.length} 处干涉</b>${c.slice(0,8).map(x=>`<p>${Y.partName[x.a]} 与 ${Y.partName[x.b]}，重叠 ${f(x.v/1000,2)} cm³</p>`).join('')}<p class="mut">红色为发生干涉的零件，实际无法装配。请返回设计，调整尺寸。</p></div>`:`<div class="info goodb"><b>无干涉</b><p>检查了 ${G.clashCount(model.parts)} 组零件之间的实体干涉。过盈、过渡配合按公称尺寸处理${X.clashNote}。</p></div>`
 S.clash=c.map(x=>[x.a,x.b,x.v]);save()
 const focus=c.length?[c[0].a,c[0].b]:reducerIds()
 partSel=c.length?null:'reducer';V3.show(focus);V3.ghostCover(false);V3.view(focus);cap(c.length?'首处干涉 · '+focus.map(id=>Y.partName[id]).join(' 与 '):'减速器总成')}
function stlDialog(){dialog('导出三维文件',`<p>每种零件一个 STL，可以直接 3D 打印，也能导入 Fusion、SolidWorks 查看。齿轮和轴已竖直放好。</p><div class="grid3"><label>比例<select id="sc"><option value="1">1∶1</option><option value=".5">1∶2</option><option value=".3333333" selected>1∶3</option><option value=".25">1∶4</option></select></label><label class="wide">范围<select id="rg"><option value="made">自制件（轴、齿轮、箱体、带轮等）</option><option value="red">减速器全部零件</option><option value="all">整机全部零件</option></select></label></div><div class="row"><button class="main" data-act="dostl">导出 ZIP</button></div><p class="mut">模型按公称尺寸生成，缩小打印时孔轴间隙也同比缩小，轴孔需要按打印机情况留 0.2～0.3 mm。滚动轴承等标准件建议买成品或只做示意。</p>`)}
function doSTL(){let sc=+$('#sc').value,rg=$('#rg').value,ids=rg==='made'?Y.made.filter(x=>!['frame','stand','drum','tail'].includes(x)):rg==='red'?reducerIds().filter(x=>x!=='oil'):bomIds(),files=[],n=0
 for(let id of ids){n++;let grp=[];for(let p of model.parts.filter(p=>p.item===id&&!['felt','gasket','oil','glass'].includes(p.mat))){for(let q of p.solid.decompose()){let v=q.volume();if(v<1){q.delete();continue}let e=grp.find(e=>Math.abs(e.v-v)<Math.max(.5,v*.0005));if(e){e.n++;q.delete()}else grp.push({v,n:1,q,mat:p.mat})}}
  grp.forEach((e,i)=>{let ax=!['base','cover','frame','stand'].includes(id)&&!['sideBolts','edgeBolts','dowel','jack','foot','gauge','drain','peep'].includes(id);let t=ax?e.q.rotate([90,0,0]):e.q.scale(1),b=t.boundingBox(),u=t.translate([-(b.min[0]+b.max[0])/2,-(b.min[1]+b.max[1])/2,-b.min[2]]),w=u.scale(sc);files.push([`${String(n).padStart(2,'0')} ${Y.partName[id]}${grp.length>1?'-'+(i+1):''}${e.n>1?' ×'+e.n:''}.stl`,stl(w.getMesh())]);[t,u,w,e.q].forEach(z=>z.delete())})}
 let txt='零件清单\r\n比例 1∶'+f(1/sc,2)+'\r\n\r\n'+ids.map(id=>{let b=bomRow(id);return [b.name,b.spec,'×'+b.qty,b.mat,b.std].join('\t')}).join('\r\n');files.push(['零件清单.txt',new TextEncoder().encode('\ufeff'+txt)])
 down(zip(files),`减速器零件_${X.name}_第${S.grp||'自定'}组.zip`,'application/zip');toast(`已导出 ${files.length-1} 个 STL 文件。`)}
function down(d,n,t){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([d],{type:t}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)}

// ───────── 装配
let asmStage=1
function visibleFor(st,done){let v=new Set(Y.stages[st-1].pre),add=s=>s.geo.forEach(x=>v.add(x));if(st===3)for(let s of Y.steps.filter(s=>s.st===2))add(s);if(st===3)v.add('base');if(st===5)for(let s of Y.steps.filter(s=>s.st===4))add(s),v.add('frame');for(let s of Y.steps.filter(s=>s.st===st&&done.includes(s.id)))add(s);return [...v]}
const viewSet=st=>X.viewSet[st]
// 同一阶段规格相同的成组件标注所属轴，避免只能靠试错分辨。
function trayName(x,g){
 const same=Y.steps.some(q=>q.id!==x.id&&q.st===x.st&&q.name===x.name&&Y.val(q.qty,g)===Y.val(x.qty,g)&&q.spec(g)===x.spec(g))
 return same&&Y.partName[x.id]||x.name
}
function asmPanel(){
 let cur=stageOf(),st=asmStage=Math.min(asmStage,Math.min(cur,5)),s=Y.stages[st-1],items=Y.steps.filter(x=>x.st===st),left=items.filter(x=>!S.done.includes(x.id)),g=model.g
 let order=[...left].sort((a,b)=>(a.id.charCodeAt(1)*7+a.id.length*13)%11-(b.id.charCodeAt(1)*7+b.id.length*13)%11)
 $('#panel').innerHTML=`<div class="stepper five">${Y.stages.map(x=>{let d=Y.steps.filter(y=>y.st===x.id).every(y=>S.done.includes(y.id));return `<button data-stage="${x.id}" class="${x.id===st?'on':''} ${d?'ok':''}" ${x.id>cur?'disabled':''}><b>${d?'✓':x.id}</b><span>${x.name}</span></button>`}).join('')}</div>
 <h2>${s.name}</h2><p class="lead">${s.lead}</p><div id="asmmsg" class="note" role="status" hidden></div>
 ${left.length?`<p class="mut">选择零件，再点击图中带序号的安装位置，也可直接拖放。剩余 ${left.length} 件，装配错误 <span id="asmErrCount">${S.err}</span> 次。</p><div class="cards tray">${order.map(x=>`<button class="card ${sel===x.id?'on':''}" data-item="${x.id}"><img alt="" src="${thumb(x.geo.filter(k=>k!=='foot'))}" draggable="false"><b>${trayName(x,g)}${Y.val(x.qty,g)>1?' ×'+Y.val(x.qty,g):''}</b><small>${esc(x.spec(g))}</small></button>`).join('')}</div><div id="where"></div>`
 :`<div class="note good">${st<5?'本阶段装配完成。':'带式输送机装配完成，可以试车。'}</div><div class="row">${st<5?`<button class="main" data-stage="${st+1}">下一阶段　${Y.stages[st].name}</button>`:'<button class="main" data-act="toTest">进入试车</button>'}</div>`}
 ${st>1?`<label class="slide">分解显示<input type="range" id="explode" min="0" max="1" step=".01" value="0"></label>`:''}
 <div class="row foot">${left.length&&S.once?'<button data-act="fast">自动完成本阶段</button>':''}<button data-act="undo" ${S.done.length?'':'disabled'}>拆下上一件</button><button data-act="reasm" ${S.done.length?'':'disabled'}>重新装配</button></div>`
 drawWhere()}
function setExplosion(value){
 V3.separate(asmStage,S.done,value)
 const slider=$('#explode');if(slider)slider.value=value
 $('#sites').hidden=value>0
 if(!value)labDirty=true
}
function asmScene(now){setExplosion(0);let st=asmStage;V3.tint();V3.ghostCover(false);V3.explode=0;V3.offsets={};if(st===1)Object.assign(V3.offsets,X.off);V3.hideRun();V3.spin(0)
 V3.station(st,S.done)
 V3.show(visibleFor(st,S.done));labels(stageLeft()?Y.sites[st]:[]);asmView(st===3?[1.05,-.95,.7]:st===5?[-.62,-1.2,.62]:st===1?[-.42,-.5,1.15]:st===4&&S.scheme!==1?[-1.45,-.44,.73]:undefined,now);cap(Y.stages[st-1].name)}
function asmView(dir,now){
 const showAll=V3.explode>0
 const ids=showAll?Object.keys(V3.items).filter(k=>V3.items[k].group.visible):viewSet(asmStage)
 const headroom=!showAll&&asmStage===2&&!S.done.includes('cover')?Math.max(100,model.g.H*.7):0
 V3.view(ids,dir,{now,pad:1.03,mx:showAll?32:labMargin(),my:showAll?65:40,headroom})
}
const stageLeft=()=>Y.steps.some(x=>x.st===asmStage&&!S.done.includes(x.id))
// 引线标注：零件上只留一个点，序号和名称排在两侧。labs 每项 {id,n,at,el,dot,ln,…}
let labs=[],labKey='',labStill=0,labDirty=false,hiSite=null
const siteDone=id=>{let q=Y.steps.filter(s=>s.st===asmStage&&s.site===id);return q.length>0&&q.every(s=>S.done.includes(s.id))}
function labels(list){let box=$('#sites');labs=list.map((s,i)=>({id:s[0],n:i+1,at:s[1],name:s[2]})).filter(s=>!siteDone(s.id));labKey='';labDirty=true;hiSite=null
 box.innerHTML=labs.length?`<svg aria-hidden="true">${labs.map(s=>`<g data-ln="${s.id}"><path class="halo"/><path class="ln"/></g>`).join('')}</svg>`+labs.map(s=>`<button class="site" data-site="${s.id}" aria-label="${s.name}"><b>${s.n}</b><span>${s.name.split('　').map(t=>`<i>${t}</i>`).join('')}</span></button>`).join('')+labs.map(s=>`<button class="dot" data-site="${s.id}" tabindex="-1" aria-hidden="true"></button>`).join(''):''
 box.classList.toggle('slim',box.clientWidth<620)
 for(let s of labs){s.el=box.querySelector(`.site[data-site="${s.id}"]`);s.dot=box.querySelector(`.dot[data-site="${s.id}"]`);s.g=box.querySelector(`[data-ln="${s.id}"]`);s.ln=[...s.g.children]}}
function dropDone(){labs=labs.filter(s=>{if(!siteDone(s.id))return true;s.el.remove();s.dot.remove();s.g.remove();return false});labDirty=true}
const labMargin=()=>labs.length?Math.max(...labs.map(s=>s.el.offsetWidth))+16:0
const crossing=(a,b)=>{let o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a[0],a[1],b[0])!==o(a[0],a[1],b[1])&&o(b[0],b[1],a[0])!==o(b[0],b[1],a[1])}
// 按左右两列排开：先按位置分边，再在竖直方向推开，最后交换次序直到引线互不相交
function arrange(W,H){let ext=V3.extent(),byX=[...labs].sort((a,b)=>a.x-b.x),h=Math.ceil(labs.length/2),lo=W<620?46:62,hi=H-(W<620?46:58)
 let wd=l=>Math.max(0,...l.map(s=>s.el.offsetWidth)),cols=[byX.slice(0,h),byX.slice(h)]
 cols.forEach((l,side)=>{if(!l.length)return;let w=wd(l),cx=side?Math.max(Math.min(ext[1]+20,W-w-8),Math.max(...l.map(s=>s.x))+16):Math.min(Math.max(ext[0]-20,w+8),Math.min(...l.map(s=>s.x))-16);cx=side?Math.min(cx,W-w-8):Math.max(cx,w+8)
  l.sort((a,b)=>a.y-b.y);let gap=Math.min(10,Math.max(2,(hi-lo-l.reduce((s,x)=>s+x.el.offsetHeight,0))/Math.max(1,l.length-1)))
  let put=()=>{let y=l.map(s=>s.y),q=l.map(s=>s.el.offsetHeight);for(let k=0;k<200;k++){let mv=0;for(let i=1;i<l.length;i++){let need=(q[i-1]+q[i])/2+gap-(y[i]-y[i-1]);if(need>.2){y[i-1]-=need/2;y[i]+=need/2;mv=1}}y[0]=Math.max(y[0],lo+q[0]/2);y[l.length-1]=Math.min(y.at(-1),hi-q.at(-1)/2);if(!mv)break}
   for(let i=1;i<l.length;i++)y[i]=Math.max(y[i],y[i-1]+(q[i-1]+q[i])/2+gap);let over=y.at(-1)+q.at(-1)/2-hi;if(over>0)for(let i=l.length-1,m=hi;i>=0;i--){y[i]=Math.min(y[i],m-q[i]/2);m=y[i]-q[i]/2-gap}
   l.forEach((s,i)=>{s.tx=cx;s.ty=y[i];s.side=side})}
  put();for(let k=0;k<60;k++){let hit=0;for(let i=0;i<l.length&&!hit;i++)for(let j=i+1;j<l.length;j++)if(crossing([[l[i].x,l[i].y],[cx,l[i].ty]],[[l[j].x,l[j].y],[cx,l[j].ty]])){[l[i],l[j]]=[l[j],l[i]];hit=1;break}if(!hit)break
   // 次序换了以后，竖直位置沿用原来的格子
   let ys=l.map(s=>s.ty).sort((a,b)=>a-b);l.forEach((s,i)=>s.ty=ys[i])}})
 for(let s of labs){let k=V3.seen(s.p);s.g.setAttribute('class',k);s.dot.className='dot '+k+(hiSite===s.id?' hi':'');if(s.cx===undefined){s.cx=s.tx;s.cy=s.ty}}}
function placeLabels(){if(!labs.length||!V3)return;let c=V3.renderer.domElement,W=c.clientWidth,H=c.clientHeight,key=[...V3.cam.position,...V3.ctl.target].map(v=>v.toFixed(0)).join()+W+'x'+H
 for(let s of labs){let p=s.at(model.g);s.p=[p[0]+(asmStage===1?X.siteOff(s.id):0),p[1],p[2]];[s.x,s.y]=V3.project(s.p)}
 // 转动视角时标注不乱跳，停下来再重排
 if(key!==labKey){labKey=key;labStill=performance.now();if(labs[0].cx===undefined)labDirty=true;else labDirty='wait'}
 if(labDirty===true||labDirty==='wait'&&performance.now()-labStill>140){arrange(W,H);labDirty=false}
 for(let s of labs){let far=Math.hypot(s.tx-s.cx,s.ty-s.cy);if(far<.6){s.cx=s.tx;s.cy=s.ty}else{s.cx+=(s.tx-s.cx)*.24;s.cy+=(s.ty-s.cy)*.24}
  s.el.style.transform=`translate(${s.cx.toFixed(1)}px,${s.cy.toFixed(1)}px) translate(${s.side?0:-100}%,-50%)`;s.dot.style.transform=`translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;let d=`M${s.cx.toFixed(1)} ${s.cy.toFixed(1)}L${s.x.toFixed(1)} ${s.y.toFixed(1)}`;s.ln.forEach(q=>q.setAttribute('d',d))}}
// 标注、引线、圆点和右侧列表里的同一位置一起变色
function hiLight(id){if(id===hiSite)return;hiSite=id;$$('[data-site],[data-ln]').forEach(e=>e.classList.toggle('hi',!!id&&(e.dataset.site||e.dataset.ln)===id))}
function drawWhere(){let w=$('#where');if(!w)return;$('#sites').classList.toggle('armed',!!sel);if(!sel){w.innerHTML='';return}w.innerHTML=`<p><b>${trayName(Y.stepOf[sel],model.g)}</b>　${esc(Y.stepOf[sel].spec(model.g))}　选择安装位置</p><div class="wh">${Y.sites[asmStage].map((s,i)=>siteDone(s[0])?`<button disabled><b>✓</b><span>${s[2]}</span></button>`:`<button data-site="${s[0]}"><b>${i+1}</b><span>${s[2]}</span></button>`).join('')}</div>`}
const msg=(t,k)=>{let e=$('#asmmsg');if(e){e.hidden=!t;e.className='note '+k;e.innerHTML=rich(t)}if(innerWidth<900||k==='warn')toast(t,k==='warn'?'bad':'')}
function tryPut(site){
 if(!sel){msg('请先选择零件。','');return}
 let s=Y.stepOf[sel],g=model.g,why=''
 if(site!==s.site)why=Y.wrongSite(s,site,g);else for(let [k,t] of s.needs||[])if(!S.done.includes(k)){why=t;break}
 if(why){S.err++;let count=$('#asmErrCount');if(count)count.textContent=String(S.err);S.log.push({t:Date.now(),id:s.id,ok:0,why});save();msg(why,'warn');let b=$(`#sites .site[data-site="${site}"]`);b?.classList.add('no');setTimeout(()=>b?.classList.remove('no'),700);return}
 install(s);msg(s.note,'good')}
function install(s,quiet){
 V3.stopMotion()
 S.done.push(s.id);S.log.push({t:Date.now(),id:s.id,ok:1});sel=null
 const was=asmStage;save();asmPanel();dropDone()
 if(!quiet)V3.fly(s,S.done)
 if(!stageLeft()){labels([]);if(allDone()){S.once=true;save()}}
 tabsState();asmStage=was
}
function fastStage(){for(let s of Y.steps.filter(x=>x.st===asmStage&&!S.done.includes(x.id))){S.done.push(s.id);S.log.push({t:Date.now(),id:s.id,ok:1,auto:1})}if(allDone())S.once=true;sel=null;save();asmPanel();asmScene();tabsState()}

// ───────── 试车
// 同一设计按额定工况的承载余量排序，轴径初估也参与。试车帧复用同一组判据。
const riskNames=()=>model.risks??=K.checks(model.g.r).filter(x=>Number.isFinite(x.sf)&&x.sf>=0).sort((a,b)=>a.sf-b.sf)
function slipFactor(load){
 const belt=riskNames().find(x=>x.name==='V 带根数')
 return belt&&load>belt.sf*1.0001?Math.max(.55,belt.sf/load):1
}
function ratedResult(){
 const r=model.g.r,v=r.vReal*slipFactor(1),ev=v/r.task.v-1
 const bad=K.checks(r).filter(x=>x.bad&&x.lv!=='tip'&&x.name!=='输送带速度')
 if(Math.abs(ev)>.05+1e-10)bad.push({name:'输送带速度',msg:S.scheme!==1?'请复核齿数和实际传动比。':'请复核实际传动比和 V 带承载能力。',val:f(ev*100,1)+'%',limit:'±5%',step:S.scheme===1?2:3})
 return {theory:r.vReal,v,ev,bad,ok:!bad.length&&!S.clash?.length}
}
const speedLine=t=>`理论带速 ${f(t.theory,3)} m/s，模拟稳态带速 ${f(t.v,3)} m/s，误差 ${f(t.ev*100,1)}%。`

function testPanel(){
 let g=model.g,r=g.r,bad=K.checks(r).filter(x=>x.lv==='warn'&&x.bad),R=riskNames(),L=S.load
 $('#panel').innerHTML=`<h2>试车</h2><p class="lead">先在额定载荷下运转，检查带速和各项校核结果，再做负载试验，找出传动装置的薄弱环节。</p>
 <div class="dials">${X.dials.map((t,i)=>`<div><small>${t}</small><b id="d${i}">0</b><i>r/min</i></div>`).join('')}<div class="big"><small>输送带</small><b id="d3">0</b><i>m/s</i></div></div>
 <div class="row"><button class="main" data-act="runstop" id="rs">${run?.on?'停车':'启动'}</button><label class="inl">慢放<select id="slow">${[[4,'1/4'],[10,'1/10'],[30,'1/30'],[100,'1/100']].map(([v,t])=>`<option value="${v}" ${v===(run?.slow||10)?'selected':''}>${t}</option>`).join('')}</select></label><label class="inl"><input type="checkbox" id="xray" checked>透视</label></div>
 <div class="row tight">${X.looks.map(x=>`<button data-look="${x[0]}">${x[1]}</button>`).join('')}</div>
 <div id="runmsg" role="status">${S.test?testText():''}</div>
 <h3>负载试验</h3><p class="mut">以额定拉力 F=${S.built.task.F} N 为 100%，逐步增大载荷，按额定点承载余量估算各项达到限值的先后，含轴径初估。${S.scheme===1?'V 带根数按电机额定功率选取，试车按工况所需功率模拟打滑，预紧保持不变。':''}开始时记录并锁定本次判断，留空记为未判断。</p>
 <div class="row"><select id="guess" aria-label="薄弱环节判断"><option value="">选择薄弱环节</option>${[...R].sort((a,b)=>a.name>b.name?1:-1).map(x=>`<option ${L?.guess===x.name?'selected':''}>${x.name}</option>`).join('')}</select><button class="main" data-act="loadtest" ${S.test?'':'disabled'}>开始试验</button></div>
 <div class="loadbar"><b id="lv">${L?f(L.stop*100,2):100}%</b><div id="bars">${L?bars(L.stop,1):''}</div></div><div id="loadmsg" role="status">${L?loadText()+verdictBox():''}</div>`
 if(bad.length&&S.test)V3.tint(Object.fromEntries(bad.filter(x=>x.part).map(x=>[x.part,0xd6341a])))}
const verdictBox=()=>`<h3>设计验证结论</h3>${verdictHTML()}<div class="row"><button class="main" data-tab="report">编写说明书</button></div>`
const bars=(k,show)=>riskNames().map(x=>{let u=x.sf===0?1:k/x.sf;return `<div class="bar ${u>=.9995?'over':u>.8?'near':''}"><span>${rich(x.name)}</span><i><u style="width:${Math.min(100,u*100).toFixed(1)}%"></u></i><em>${f(u*100,0)}%</em></div>`}).join('')
function testText(){
 const t=ratedResult(),nc=S.clash?.length||0
 return `<div class="note ${t.ok?'good':'warn'}"><b>${t.ok?'试车合格':'试车不合格，有 '+(t.bad.length+(nc?1:0))+' 项不满足要求'}</b>
 ${nc?`<p><strong>零件干涉</strong>　${S.clash.slice(0,3).map(x=>Y.partName[x[0]]+'与'+Y.partName[x[1]]).join('，')}发生干涉，无法装配。</p>`:''}
 <p>${speedLine(t)}目标 ${model.g.r.task.v} m/s。${t.v<t.theory?'V 带打滑，带速按模拟稳态值判断。':''}</p>
 ${t.bad.map(x=>`<p><strong>${rich(x.name)}</strong>　${rich(x.val||'')}，要求 ${rich(x.limit||'')}。${rich(x.msg)}　<button class="lnk" data-goto="${K.fixStep(x)}">修改第 ${K.fixStep(x)} 步</button></p>`).join('')}</div>`
}
function beginLoad(){
 if(!S.test||!allDone()||!riskNames().length||run?.mode==='load'&&run.on)return
 const guess=$('#guess')
 const attempt={t:Date.now(),guess:guess.value}
 S.attempts.push(attempt);save()
 startRun();Object.assign(run,{mode:'load',load:.3,attempt})
 guess.disabled=true;$('[data-act=loadtest]').disabled=true
 $('#loadmsg').textContent='第 '+S.attempts.length+' 次试验 · 已锁定判断：'+(attempt.guess||'未判断')
 $('#lv').textContent='30%';$('#bars').innerHTML=bars(.3)
}
function unlockLoad(){
 const guess=$('#guess')
 if(guess){guess.disabled=false;$('[data-act=loadtest]').disabled=!S.test}
}
function invalidateRun(){
 for(const a of S.attempts)a.previousAssembly=true
 S.test=S.load=null
}
function attemptRows(){
 if(!S.attempts.length)return ''
 return `<h3>负载试验记录</h3><table><thead><tr><th>次数</th><th>所属装配</th><th>启动时的判断</th><th>结果</th></tr></thead><tbody>${S.attempts.map((a,i)=>`<tr><td>${i+1}</td><td>${a.previousAssembly?'历史装配 · 不计入本次':'本次装配'}</td><td>${esc(a.guess||'未判断')}</td><td>${a.first?esc(a.first)+' · '+f(a.stop*100,2)+'%':'中途停止'}</td></tr>`).join('')}</tbody></table>`
}
function loadText(){let L=S.load,x=riskNames().find(y=>y.name===L.first);return `<div class="note ${L.stop>=1?'good':'warn'}"><b>载荷增大到额定载荷的 ${f(L.stop*100,2)}% 时，${rich(L.first)}最先达到许用值，是薄弱环节。</b><p>${L.guess?(L.guess===L.first?'与试验前的判断一致。':`试验前判断的是${rich(L.guess)}，该项在 ${f((riskNames().find(y=>y.name===L.guess)?.sf||0)*100,0)}% 时达到许用值。`):'试验前未作判断。'}${L.stop<1?'未达到额定载荷就已超过许用值，设计不合格。':'许用值已计入安全系数，达到许用值不等于立即损坏。'}</p><p>${x?`要提高传动装置的承载能力，应先修改这一项。<button class="lnk" data-goto="${K.fixStep(x)}">返回第 ${K.fixStep(x)} 步</button>`:''}</p></div>`}
function startRun(){run={on:true,w:0,slow:run?.slow||10,t:0,sv:0,sc:0,th:run?.th||0,load:1,mode:'rated'};V3.runway();V3.tint();$('#rs').textContent='停车'}
function stopRun(){
 if(run?.mode==='load'){
  run.mode='interrupted';unlockLoad();$('#loadmsg').textContent='本次试验已停止，保留启动时的判断。'
 }
 if(run)run.on=false;let b=$('#rs');if(b)b.textContent='启动'}
function look(k){let q=X.looks.find(x=>x[0]===k),d=q[2]?[q[2],q[3]]:[Object.keys(V3.items).filter(x=>x!=='guard')];V3.view(d[0],d[1]||[-.62,-1.2,.62],{floor:V3.items.stand?.box.min.z,pad:k==='all'?1.04:1.1})}
function tickRun(dt){if(tab!=='test'||!run)return;let g=model.g,r=g.r,goal=run.on?1:0;run.w+=(goal-run.w)*Math.min(1,dt*2.4);if(!run.on&&run.w<.004)run.w=0
 let slipK=1;if(run.mode==='load'&&run.on&&run.w>.95){run.load+=dt*.22;let R=riskNames(),x=R[0];if(run.load>=x.sf){run.load=x.sf;endLoad(x)}$('#lv').textContent=f(run.load*100,2)+'%';$('#bars').innerHTML=bars(run.load)}
 slipK=slipFactor(run.load);if(run.on&&run.w>.998)run.w=1
 let nm=g.mot.n*run.w,w1=nm*slipK/X.ratio1(g.c),dth=w1*2*Math.PI/60*dt/run.slow;run.th+=dth;V3.spin(run.th);run.sv+=dth*(g.c.d2||0)/2;run.sc+=dth/r.u*g.R;V3.travel(run.sv,run.sc,1);run.t+=dt
 X.speeds(nm,w1,r).forEach((v,i)=>$('#d'+i).textContent=v);$('#d3').textContent=f(r.vReal*run.w*slipK,3)
 if(run.on&&run.mode==='rated'&&run.t>2.6&&!run.told){run.told=true;const {v,theory,ev,ok}=ratedResult();S.test={t:Date.now(),v,theory,ev,ok};let h=testText();save();$('#runmsg').innerHTML=h;$('[data-act=loadtest]').disabled=false;let bad=K.checks(r).filter(x=>x.lv==='warn'&&x.bad&&x.part);V3.tint(Object.fromEntries(bad.map(x=>[x.part,0xd6341a])));tabsState()}}
function endLoad(x){run.mode='done';Object.assign(run.attempt,{stop:x.sf,first:x.name});S.load={...run.attempt};save();stopRun();unlockLoad();$('#loadmsg').innerHTML=loadText()+verdictBox();if(x.part)V3.tint({[x.part]:0xd6341a});tabsState()}

// ───────── 说明书
// 参考方案的减速器质量，用来判断设计是否过重
function refMass(){let t=S.built.task,k=S.scheme+JSON.stringify(t);if(refMass.k===k)return refMass.v;try{let c=K.reference(t),g=G.layout(t,c),ps=G.build(g,new Set(reducerIds()));let v=ps.filter(p=>p.mat!=='oil').reduce((s,p)=>s+p.solid.volume()*(rho[p.mat]||7.85e-6),0);G.free(ps);refMass.k=k;return refMass.v=v}catch{return NaN}}
function verdict(){
 const r=model.g.r, checks=K.checks(r).filter(x=>x.lv!=='tip'&&x.name!=='输送带速度')
 const bad=checks.filter(x=>x.bad),nc=S.clash?.length||0,ready=allDone()
 const R=riskNames(),w=R[0],t=ratedResult(),done=ready&&S.test&&S.load
 const m=reducerIds().filter(x=>x!=='oil').reduce((s,x)=>s+mass(x),0),k=m/refMass()
 const slack=R.filter(x=>x.sf>4&&!/寿命/.test(x.name)).map(x=>x.name)
 const rows=[
 ['静态校核',!bad.length,bad.length?bad.map(x=>x.name).join('、')+'不满足':'已检查强度、寿命、结构与润滑，含轴径初估。'],
 ['实体干涉',!nc,nc?nc+' 处零件干涉':'参与检查的零件无干涉'+X.clashNote+'。'],
 ['装配',ready?true:null,`${S.done.length} / ${Y.steps.length} 步，装配错误 ${S.err} 次`],
 ['额定试车',ready&&S.test?t.ok:null,ready&&S.test?(t.ok?'额定工况各项满足要求。':'请复核不满足的项目。'):'完成装配后启动额定试车。'],
 ['模拟稳态带速',ready&&S.test?Math.abs(t.ev)<=.05+1e-10:null,ready&&S.test?speedLine(t)+'允许 ±5%。':'额定试车后记录带速。'],
 ['负载试验',done?S.load.stop>=1:null,done?`${S.load.first}，在额定载荷的 ${f(S.load.stop*100,2)}% 达到限值。`:'完成额定试车后进行负载试验。'],
 ['减速器质量','info',`减速器约 ${f(m,1)} kg。${Number.isFinite(k)?'为参考质量的 '+f(k*100,0)+'%。'+(k>=1.2?'可考虑减小中心距或齿宽。':''):''}${slack.length?slack.slice(0,4).join('、')+'的余量较大，请说明原因。':''}`]]
 const failed=rows.some(([,pass])=>pass===false)
 const pending=stale()||!done||!w
 const title=stale()?'历史版本 · 当前设计待验证':failed?'设计不合格':pending?'实训未完成 · 待验证':'设计合格'
 return {rows,title,ok:!failed&&!pending,pending}
}
function verdictHTML(){
 const v=verdict()
 return `<div class="verdict ${v.ok?'yes':v.pending?'pending':'no'}"><b>${v.title}</b><table><tbody>${v.rows.map(([a,o,t])=>`<tr><td>${a}</td><td class="${o===null||o==='info'?'mid':o?'yes':'no'}">${o===null?'待验证':o==='info'?'参考':o?'合格':'不合格'}</td><td>${rich(t)}</td></tr>`).join('')}</tbody></table></div>`
}
function report(){
 if(S.built)ensureModel();let raw=S.built?.raw||S.raw,task=S.built?.task||S.task,r=K.derive(task,raw),img=''
 if(S.built&&V3){ensureModel();let g=model.g;V3.offsets={};V3.explode=0;V3.hideRun();V3.tint();V3.ghostCover(false);V3.spin(0);let all=Object.keys(V3.items).filter(x=>x!=='guard');V3.show(all);let a=V3.shot(1500,760,all,[-.62,-1.2,.62]);V3.show(reducerIds());V3.ghostCover(true);let b=V3.shot(1100,760,reducerIds());V3.ghostCover(false);img=`<figure><img src="${a}" alt="整机"><figcaption>图 1　带式输送机</figcaption></figure><figure><img class="mid" src="${b}" alt="减速器"><figcaption>图 2　减速器，箱盖透明显示</figcaption></figure>`}
 let auto=(S.built?S.built.assisted:S.assisted)||{},calc=K.fields.filter(x=>x.kind==='calc'&&!auto[x.id]),tries=S.built?.tries??(S.built?{}:S.tries),seen=calc.filter(x=>tries[x.id]!==undefined),first=seen.filter(x=>!tries[x.id]).length
 $('#report').innerHTML=`<div class="tools noprint"><button class="main" data-act="print">打印或存为 PDF</button><button data-act="export">导出进度文件</button><button data-act="import">导入进度文件</button></div><article>
 <h1>带式输送机传动装置设计计算说明书</h1><p class="who">${esc(S.name||'　　　　')}　第 ${(S.built?.grp??S.grp)||'自定'} 组　${S.built?'第 '+S.rev+' 版　':'草稿　'}${new Date().toLocaleDateString('zh-CN')}${S.demo?'　<b class="demo">含演示数据</b>':''}</p>
 ${stale()?`<p class="note warn">历史版本 · 已变更：${revisions().join('、')}。以下是上次生成的记录。请回到设计页校核并更新，再提交说明书。</p>`:!S.built||!allDone()||!S.test||!S.load?'<p class="note warn">草稿 · 实训尚未完成。未执行的验证项目不计为合格。</p>':''}
 <h2>设计任务</h2><p>传动方案为${X.name}。${X.brief}</p><p>输送带拉力 F=${task.F} N，带速 v=${task.v} m/s，滚筒直径 D=${task.D} mm。单班制，每年 300 天，使用 ${task.years} 年，单向运转，载荷有轻微冲击，带速允许误差 ±5%。</p>${model&&S.built?`<h2>设计验证结论</h2>${verdictHTML()}<p class="mut">按${X.basis}、标准尺寸和三维实体干涉得出，不能代替实物试验。图纸表达和答辩由教师另行评定。</p>`:''}${img}
 ${K.steps.map(s=>`<h2>${s.n}　${s.name}</h2><table><thead><tr><th>项目</th><th>公式或依据</th><th>代入</th><th>结果</th></tr></thead><tbody>${K.stepFields(s.n).map(x=>{let v=raw[x.id]??'',t=x.kind==='pick'?String(x.opt.find(o=>String(o.v)===String(v))?.t??'').split('　')[0]:v;return `<tr><td>${rich(x.label)}</td><td>${rich(x.kind==='calc'?x.form:x.note||'')}</td><td>${x.kind==='calc'&&v!==''&&Number.isFinite(r[x.key])?rich(x.sub(r)):'选定'}</td><td class="n">${esc(t)||'未填'} ${x.unit||''}${auto[x.id]?'（辅助）':''}</td></tr>`}).join('')}</tbody></table>
 ${s.n===2&&S.scheme===1&&[r.n1,r.T1].every(Number.isFinite)?`<p>按实选带轮修正Ⅰ轴参数。直径比为 ${r.c.d2} / ${r.c.d1} = ${f(r.ibReal,4)}，转速为 ${f(r.n1,2)} r/min，转矩为 ${f(r.T1,2)} N·m。后续计算采用修正值。</p>`:''}
 ${(c=>c.length?`<table class="ct"><thead><tr><th>校核项目</th><th>计算值</th><th>要求</th><th>结论</th></tr></thead><tbody>${c.map(x=>`<tr><td>${rich(x.name==='输送带速度'?'理论输送带速度（未计打滑）':x.name)}</td><td>${rich(x.val)}</td><td>${rich(x.limit)}</td><td class="${x.bad?'no':'yes'}">${x.bad?'不满足':'满足'}</td></tr>`).join('')}</tbody></table>`:'')(K.checks(r).filter(x=>x.step===s.n&&x.lv==='warn'&&x.val))}`).join('')}
 ${r.cp?'<h2>联轴器最终选型</h2>'+couplingSelection(r,S.scheme===2,true):''}
 ${moments(r,S.scheme===2)}${shaftPlots(r,S.scheme===2)}
 ${model?`<h2>零件明细</h2><table><thead><tr><th>序号</th><th>名称</th><th>规格</th><th>数量</th><th>材料</th><th>标准</th></tr></thead><tbody>${bomIds().map((id,i)=>{let b=bomRow(id);return `<tr><td>${i+1}</td><td>${b.name}</td><td>${esc(b.spec)}</td><td>${b.qty}</td><td>${b.mat}</td><td>${b.std}</td></tr>`}).join('')}</tbody></table>`:''}
 <h2>装配与试车</h2><table><tbody><tr><td>首次计算正确项数${Object.keys(auto).length?'（不含辅助项）':''}</td><td>${first} / ${calc.length}</td></tr><tr><td>零件生成次数</td><td>${S.rev||0}</td></tr><tr><td>装配进度</td><td>${S.done.length} / ${Y.steps.length} 步，装配错误 ${S.err} 次${S.log.some(x=>x.auto)?'，含自动装配':''}</td></tr>
 <tr><td>本次装配 · 试车</td><td>${S.test?`${speedLine(ratedResult())}${ratedResult().ok?'合格':'不合格'}`:'未进行'}</td></tr><tr><td>本次装配 · 负载试验</td><td>${S.load?`载荷为额定载荷的 ${f(S.load.stop*100,2)}% 时，${rich(S.load.first)}最先达到许用值。试验前判断为${rich(S.load.guess||'未判断')}`:'未进行'}</td></tr></tbody></table>
 ${attemptRows()}
 ${S.log.some(x=>!x.ok)?`<h3>装配中出现的错误</h3><ul>${S.log.filter(x=>!x.ok).slice(0,20).map(x=>`<li>${Y.stepOf[x.id].name}　${rich(x.why)}</li>`).join('')}</ul>`:''}
 <h2>设计小结</h2><p class="mut noprint">说明以下三点：薄弱环节及其原因；修改过的参数和受影响的零件；需要通过实物试验验证的内容。</p><textarea id="sum" class="noprint" rows="6">${esc(S.sum||'')}</textarea><p class="sumtext">${esc(S.sum||'')}</p></article>`}

// ───────── 总控
// 独立观察窗口不改动装配工位、试车记录和原相机。
const redDialog=$('#redDialog'),redAmount=$('#redAmount')
let redView,redIds
function redFit(dir){
 if(!redDialog.open||!redView)return
 redView.size()
 redView.view(redIds,dir||redView.cam.position.clone().sub(redView.ctl.target).normalize().toArray(),{now:true,pad:1.07,mx:18,my:16})
}
function redSplit(){
 const dir=redView.cam.position.clone().sub(redView.ctl.target).normalize().toArray()
 redView.separate(6,S.done,Number(redAmount.value)/100)
 redFit(dir)
}
$('#redOpen').onclick=()=>{
 if(!model||stageOf()<3)return
 redDialog.showModal()
 try{
  redView??=create($('#redCanvas'))
  redIds=reducerIds().filter(k=>k!=='oil'&&V3.items[k]&&
    !Y.steps.some(s=>s.st===3&&s.geo.includes(k)&&!S.done.includes(s.id)))
  redView.load(model.g,model.parts.filter(p=>redIds.includes(p.item)))
  redView.show(redIds)
  $('#redTitle').textContent=(S.scheme===2?'二级':'一级')+'减速器爆炸视图'
  $('#redTools [data-angle=front]').textContent=X.front
  redAmount.value='100'
  redFit(views.iso);redSplit()
 }catch(e){redDialog.close();console.error(e);toast('无法打开爆炸视图，请检查 WebGL 2 支持。','bad')}
}
$('#redExit').onclick=()=>redDialog.close()
redDialog.onclose=()=>redView?.clear()
redAmount.oninput=redSplit
$('#redTools').onclick=e=>{if(e.target.dataset.angle)redFit(views[e.target.dataset.angle])}
new ResizeObserver(()=>{if(redDialog.open&&redView?.g)redFit()}).observe($('#redCanvas'))
function tabsState(){
 $('#redOpen').hidden=!S.built||!['asm','parts','test'].includes(tab)||stageOf()<3
 let ok={design:1,parts:!!S.built,asm:!!S.built,test:!!S.built&&allDone(),report:1};$$('#tabs button').forEach(b=>{b.disabled=!ok[b.dataset.tab];b.classList.toggle('on',b.dataset.tab===tab)});let b=$('#banner');b.hidden=!(stale()&&tab!=='design'&&tab!=='report');return ok}
function go(t){if(!tabsState()[t])return;V3?.stopMotion();if(run){run.on=false;run.w=0;run=null}tab=t;if(t==='report')$('#toast').className='';if(t!=='design')intro(false);sel=null;document.body.dataset.tab=t;tabsState();$('#main').hidden=t==='report';$('#report').hidden=t!=='report';$('#sites').innerHTML='';$('#sites').hidden=false;labs=[];$('#views').hidden=false
 if(t==='design'){run=null;V3?.hideRun();V3?.tint();pvKey='';designPanel()}
 else if(t==='report')report()
 else{if(!ensureModel())return;V3.stopMotion();V3.offsets={};V3.explode=0;V3.hideRun();V3.tint();V3.spin(0);V3.ghostCover(false)
  if(t==='parts')partsPanel();if(t==='asm'){asmStage=Math.min(5,stageOf());asmPanel();asmScene(true)}
  if(t==='test'){V3.show(Object.keys(V3.items));V3.ghostCover(true);V3.runway();testPanel();look('all');cap('')}}
 $('#panel').scrollTop=0;scrollTo(0,0)}
function teacher(){dialog('教师工具',`<p>用于备课和投屏。使用后说明书上会标注“含演示数据”。</p><div class="col"><button data-act="fill">填入第 ${S.grp||'自定'} 组的参考方案（${X.name}）</button><button data-act="fillstep">填入当前步骤</button><button data-act="fastall" ${S.built?'':'disabled'}>完成全部装配</button></div><h3>进度</h3><div class="col"><button data-act="export">导出进度文件</button><button data-act="import">导入进度文件</button><button data-act="reset">清空，重新开始</button></div><p class="mut">参考方案不是唯一答案，学生选取的齿数、轴径等可以不同。</p>`)}
const fillRef=only=>{let c;try{
 if(invalidTask())throw Error()
 c=referenceStatus().ref
 if(!c||K.fields.some(x=>x.kind!=='pick'&&!Number.isFinite(+c[x.id])))throw Error()
 }catch{toast('当前工况无法配齐参考数据。请先检查自定参数或手动选型。','bad');return null}for(let x of K.fields)if(!only||x.step===only){if(S.assisted)delete S.assisted[x.id];delete S.drafts[x.id];S.raw[x.id]=c[x.id];S.seen[x.id]=1}S.demo=true;save()
 let n=only?0:K.checks(K.derive(S.task,S.raw)).filter(x=>x.bad&&x.lv!=='tip').length;if(n)toast(`这组数据超出平台数据表的适用范围，参考方案还有 ${n} 项不满足要求，仅供参考。`,'bad');return !n}
const act={assist:assistStep,
 tables:tablesBox,flow:flowBox,check:checkStep,close:()=>$('#dlg').close(),make:makeAll,clash:runClash,stl:stlDialog,dostl:()=>{doSTL();$('#dlg').close()},
 next:()=>{step++;designPanel();$('#panel').scrollTop=0},toAsm:()=>go('asm'),toTest:()=>go('test'),fast:fastStage,teacher,
 undo:()=>{let i=S.done.pop();S.log.push({t:Date.now(),id:i,ok:1,undo:1});invalidateRun();save();asmStage=Y.stepOf[i].st;sel=null;asmPanel();asmScene();tabsState()},
 reasm:()=>{if(confirm('拆下全部零件，重新装配？')){S.done=[];S.err=0;S.log=[];invalidateRun();asmStage=1;sel=null;save();asmPanel();asmScene();tabsState()}},
 fill:()=>{$('#dlg').close();let ok=fillRef();if(ok===null)return;step=6;if(tab!=='design')go('design');else designPanel();if(ok)toast('已填入参考方案。')},
 fillstep:()=>{$('#dlg').close();fillRef(step);if(tab!=='design')go('design');else designPanel()},
 fastall:()=>{$('#dlg').close();for(let s of Y.steps)if(!S.done.includes(s.id)){S.done.push(s.id);S.log.push({t:Date.now(),id:s.id,ok:1,auto:1})}S.demo=true;S.once=true;save();go('test')},
 runstop:()=>{if(run?.on)stopRun();else startRun()},
 loadtest:beginLoad,
 print:()=>{$('.sumtext').textContent=S.sum||'';window.print()},
 export:()=>{flushSave();down(JSON.stringify(S),`减速器实训_${X.name}_${S.name||'第'+S.grp+'组'}.json`,'application/json')},
 import:()=>$('#file').click(),
 reset:()=>{if(!progress.canReplace())return;if(confirm('重新开始将清空当前版本三种方案的进度及本机历史副本，已下载的文件保留。需要保留时，请先取消并点击“保存进度”下载备份。确定清空？')){if(!progress.canReplace())return;progress.clearHistory();model&&G.free(model.parts);useScheme(3);S=fresh();model=null;thumbs={};V3.g=null;step=1;save();flushSave();$('#dlg').close();go('design')}},
 rebuild:()=>{go('design')}}
const views={iso:[-.75,-1.15,.72],top:[0,-.02,1],front:[0,-1,.06],side:[1,-.02,.08]}
document.addEventListener('pointerover',e=>{if(!drag?.el&&tab==='asm')hiLight(e.target.closest?.('[data-site]')?.dataset.site||null)})
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return
 let d=b.dataset;if(d.cp){
  S.raw[d.cp]=b.value;save();refreshDesign();toast('已选用 '+b.value+'，第 4 步已同步更新。')
 }else if(d.progress)act[d.progress]();else if(d.act)act[d.act]?.();else if(d.tab)go(d.tab);else if(d.step){step=+d.step;designPanel();$('#panel').scrollTop=0}
 else if(d.ps!==undefined)selectPart(d.ps);else if(d.stage){asmStage=+d.stage;sel=null;asmPanel();asmScene()}
 else if(d.item){if(dragged)return;sel=sel===d.item?null:d.item;$$('[data-item]').forEach(x=>x.classList.toggle('on',x.dataset.item===sel));setExplosion(0);drawWhere()}
 else if(d.site)tryPut(d.site);else if(d.look)look(d.look);else if(d.goto){$('#dlg').open&&$('#dlg').close();step=+d.goto;go('design');$('#panel').scrollTop=0}
 else if(d.view&&tab==='asm')asmView(views[d.view])
 else if(d.view){let ids=Object.entries(V3.items).filter(([k,i])=>i.group.visible&&k!=='guard').map(x=>x[0]);V3.view(ids,views[d.view])}})
document.addEventListener('input',e=>{let t=e.target;if(t.dataset.f){if(S.assisted)delete S.assisted[t.dataset.f];const id=t.dataset.f
 if(t.tagName==='SELECT')S.raw[id]=t.value
 else{
  const value=evalExpr(t.value)
  S.raw[id]=value??''
  if(t.value!==S.raw[id])S.drafts[id]=t.value
  else delete S.drafts[id]
 }
 save();$('#stepmsg').className='';$('#stepmsg').innerHTML='';refreshDesign()}
 else if(t.id==='who'){
  if(!S.name||t.dataset.confirmed){S.name=t.value;save()}
 }else if(t.id==='explode'){setExplosion(+t.value)}else if(t.id==='sum'){S.sum=t.value;save()}
 else if(t.dataset.task){
  const k=t.dataset.task,v=+t.value,[lo,hi]=taskLimits[k]
  if(v>=lo&&v<=hi){S.task={...S.task,[k]:v};delete S.taskDrafts[k]}
  else S.taskDrafts[k]=t.value
  save();refreshDesign()
 }
})
document.addEventListener('focusin',e=>{
 const t=e.target
 if(t.id==='who'){if(S.name)delete t.dataset.confirmed;else t.dataset.confirmed='1'}
 if(t.dataset.f&&S.drafts[t.dataset.f]!=null)t.value=S.drafts[t.dataset.f]
})
document.addEventListener('toggle',e=>{if(e.target.id==='guide'&&S.gd!==e.target.open){S.gd=e.target.open;save()}},true)
document.addEventListener('change',e=>{let t=e.target;if(t.id==='advOn'){S.adv=t.checked;save();refreshDesign()}if(t.dataset.f&&t.tagName==='INPUT'){let v=evalExpr(t.value);if(t.value.trim()&&v===null)toast('算式格式有误，请只使用数字、加减乘除、括号、^ 和 √。','bad');else if(v!==null)t.value=v}
 else if(t.id==='who'&&S.name!==t.value){
  if(S.name&&!confirm('继续使用当前作业，只更改署名？如需更换学生，请取消，下载原作业后再点“重新开始”。')){t.value=S.name;return}
  S.name=t.value;save()
 }
 else if(t.id==='sch')setScheme(+t.value)
 else if(t.id==='grp'){S.grp=+t.value;S.taskDrafts={};if(S.grp)S.task=taskOf(S.grp);save();pvKey='';designPanel()}else if(t.id==='slow'&&run)run.slow=+t.value;else if(t.id==='slow')run={on:false,w:0,slow:+t.value,th:0,sv:0,sc:0,t:0,load:1};else if(t.id==='xray')V3.ghostCover(t.checked)
 else if(t.id==='file'){
  const file=t.files[0];t.value=''
  if(!file||!progress.canReplace())return
  file.text().then(text=>{
   const q=progress.parse(text)
   if(!progress.canReplace()||!confirm('已检查文件。导入将替换本版本三种方案的进度。需要保留当前作业时，请先取消并下载备份。确定导入？'+(q.assemblyNotice?'\n'+q.assemblyNotice:'')))return
   if(!progress.canReplace())return
   if(S.built||S.name||Object.keys(S.raw).length>Object.keys(K.defaults).length)progress.archive('导入前')
   G.free(model?.parts);useScheme(q.scheme);S={...fresh(),...q}
   V3.g=null;run=null;step=1;model=null;thumbs={};save();flushSave();$('#dlg').close();go('design')
   toast('进度已导入。')
  }).catch(e=>{if($('#dlg').open)$('#dlg').close();toast(e.message||'导入失败，请检查进度文件。','bad')})
 }
})
document.addEventListener('submit',e=>{e.preventDefault();checkStep()})
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.f){e.preventDefault();e.target.blur();checkStep()}})
let drag=null,dragged=false
document.addEventListener('pointerdown',e=>{dragged=false;let c=e.target.closest('[data-item]');if(c&&e.button===0)drag={id:c.dataset.item,x:e.clientX,y:e.clientY,src:c.querySelector('img').src,touch:e.pointerType==='touch'}})
document.addEventListener('pointermove',e=>{if(!drag||drag.touch)return;if(!drag.el&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>9){setExplosion(0);sel=drag.id;$$('[data-item]').forEach(x=>x.classList.toggle('on',x.dataset.item===sel));drawWhere();drag.el=Object.assign(document.createElement('img'),{src:drag.src,className:'drag'});document.body.append(drag.el)}
 if(drag.el){drag.el.style.transform=`translate(${e.clientX-70}px,${e.clientY-48}px)`;hiLight(near(e))}})
// 拖放落点：落在标注上优先，否则取最近的圆点
const near=e=>{let best=null,m=46,o=$('#sites').getBoundingClientRect();for(let s of labs){let r=s.el.getBoundingClientRect(),q=Math.hypot(Math.max(r.left-e.clientX,0,e.clientX-r.right),Math.max(r.top-e.clientY,0,e.clientY-r.bottom)),d=Math.min(q<1?-1:q+12,Math.hypot(o.left+s.x-e.clientX,o.top+s.y-e.clientY));if(d<m){m=d;best=s.id}}return best}
document.addEventListener('pointerup',e=>{if(drag?.el){drag.el.remove();dragged=true;let n=near(e);hiLight(null);if(n)tryPut(n);setTimeout(()=>dragged=false,30)}drag=null})
addEventListener('beforeprint',()=>{if(tab!=='report')go('report');if($('.sumtext'))$('.sumtext').textContent=S.sum||''})
async function start(){
 try{let w=await Module({wasmBinary:wasm});w.setup();G1.init(w);G1.setMesh(w.Mesh)}catch(e){console.error(e);$('#panel').innerHTML='<div class="note warn">三维建模内核没有启动。请把文件保存到本机，用新版 Chrome 或 Edge 打开。</div>';return}
 try{V3=create($('#view'))}catch(e){console.error(e);$('#panel').innerHTML='<div class="note warn">这台电脑没有启用 WebGL 2，无法显示三维画面。请在浏览器设置中打开硬件加速，或换一台电脑。</div>';return}
 V3.onframe=dt=>{if(!redDialog.open){placeLabels();tickRun(dt)}}
 let down0=null,cv=V3.renderer.domElement;cv.addEventListener('pointerdown',e=>down0=[e.clientX,e.clientY]);cv.addEventListener('pointerup',e=>{if(!down0||Math.hypot(e.clientX-down0[0],e.clientY-down0[1])>5)return;let k=V3.pick(e.clientX,e.clientY);if(k){cap(Y.partName[k]);if(tab==='parts'&&partSel!==k&&bomIds().includes(k))selectPart(k)}})
 window.LAB={get labs(){return labs},get S(){return S},get K(){return K},get G(){return G},get Y(){return Y},get X(){return X},setScheme,V3,get model(){return model},go,act,save};$('#boot').remove();useScheme(S.scheme);let i0=states().findIndex(x=>!x.done);step=i0<0?6:i0+1;go('design');if(progress.restored?.assemblyNotice)toast(progress.restored.assemblyNotice,'warn')}
start()
