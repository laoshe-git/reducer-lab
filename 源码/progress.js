// 进度数据与模型分开校验。只有通过预检后，调用方才替换活动方案。
import {groups} from './data.js'
import {evalExpr} from './expression.js'
import {directoryBackup} from './backup.js'

const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const string=x=>typeof x==='string'
const num=Number.isFinite
const count=n=>Number.isSafeInteger(n)&&n>=0
const flag=n=>typeof n==='boolean'||n===0||n===1
const optional=(x,test)=>x===undefined||test(x)
const requireValue=(ok,label)=>{if(!ok)throw Error('进度文件中'+label+'不完整或格式不正确，原进度已保留。')}
const ranges={F:[500,5000],v:[.5,3],D:[150,400]}
const validTask=t=>record(t)&&Object.entries(ranges).every(([k,[lo,hi]])=>num(t[k])&&t[k]>=lo&&t[k]<=hi)
 &&['years','hours'].every(k=>optional(t[k],n=>num(n)&&n>0))
const validGroup=n=>count(n)&&n<=10
const validTest=t=>record(t)&&num(t.v)&&num(t.ev)&&optional(t.t,num)&&optional(t.ok,flag)&&optional(t.theory,num)
const validLoad=l=>record(l)&&string(l.guess)&&string(l.first)&&num(l.stop)&&l.stop>=0&&optional(l.t,num)
const mapOf=(obj,check)=>record(obj)&&Object.entries(obj).every(([id,v])=>check(v,id))
const validID=s=>string(s)&&/^[a-zA-Z0-9_一-龥-]{1,100}$/.test(s)
const schemeKeys=new Set(['grp','task','taskDrafts','raw','drafts','attempts','assisted','seen','tries','demo','built','sig','clash','rev','done','err','log','once','test','load','sum'])

// 旧版允许提前装轴承盖、提前绕输送带。保留原日志，只在其末尾记一次规则切换。
// 回放至此时只重排仍在位的旧件。前置未完成的退回零件盘，不代做任何步骤。
function replayAssembly(s,Y,verify,legacy){
 const stepID=id=>string(id)&&Object.hasOwn(Y.stepOf,id)
 verify(Array.isArray(s.done)&&s.done.every(stepID)&&new Set(s.done).size===s.done.length,'装配步骤')
 verify(Array.isArray(s.log),'装配日志')
 const boundary=legacy?s.log.length:s.log.findIndex(x=>record(x)&&x.migration===2)
 const stack=[],installed=new Set()
 let oldOrder=false
 function put(id,old){
  const step=Y.stepOf[id]
  verify(!installed.has(id)&&Y.steps.every(item=>item.st>=step.st||installed.has(item.id)),'装配顺序')
  for(const [prev] of step.needs||[]){
   if(installed.has(prev))continue
   const changed=step.cap&&['cover','dowel','sideBolts','edgeBolts'].includes(prev)||id==='cbelt'&&prev==='coupling'
   verify(old&&changed,'装配顺序')
   oldOrder=true
  }
  stack.push(id);installed.add(id)
 }
 function upgrade(){
  const original=stack.splice(0),waiting=[]
  installed.clear()
  const ready=id=>(Y.stepOf[id].needs||[]).every(([prev])=>installed.has(prev))
  let moved=0
  for(const id of original){
   if(!ready(id)){waiting.push(id);continue}
   put(id,false)
   while(waiting.length&&ready(waiting[0])){put(waiting.shift(),false);moved++}
  }
  const changes=[]
  if(moved)changes.push('已调整 '+moved+' 步装配顺序')
  if(waiting.length)changes.push(waiting.map(id=>Y.partName[id]).join('、')+'已退回零件盘，请完成前置步骤后重装')
  return changes.join('，')
 }
 for(const [i,item] of s.log.entries()){
  verify(record(item),'装配日志')
  if(item.migration!==undefined){
   verify(i===boundary&&oldOrder&&item.migration===2&&item.ok===1&&Object.keys(item).length===2,'装配迁移记录')
   upgrade()
   continue
  }
  verify(stepID(item.id)&&flag(item.ok)&&optional(item.why,string)&&optional(item.t,num)&&optional(item.auto,flag)&&optional(item.undo,flag),'装配日志')
  if(item.undo){
   verify(item.ok&&stack.pop()===item.id,'撤销装配日志')
   installed.delete(item.id)
  }else if(item.ok)put(item.id,i<boundary)
 }
 // 先核对原始顺序，损坏的日志不得通过迁移补齐。
 verify(stack.length===s.done.length&&stack.every((id,i)=>s.done[i]===id),'装配日志与进度')
 if(legacy&&oldOrder){
  const note=upgrade()
  s.done=stack
  s.log.push({migration:2,ok:1})
  return note
 }
}

function checkScheme(s,task,n,schemes,preview,legacy,notices){
 const [K,G,Y]=schemes[n],where=Y.ui.name+'的'
 const verify=(ok,label)=>requireValue(ok,where+label)
 const fields=K.fieldOf
 let risks=[]
 const matchesGroup=(t,i)=>!i||['F','v','D'].every((k,j)=>t[k]===groups[i-1][j])
 const known=k=>Object.hasOwn(fields,k)
 const rawOK=(value,k)=>{
  if(!known(k)||(!string(value)&&!num(value)))return false
  if(value==='')return true
  const fd=fields[k]
  return fd.kind==='pick'?fd.opt.some(item=>String(item.v)===String(value)):String(value).trim()!==''&&num(+value)
 }
 function table(x,built){
  verify(record(x)&&mapOf(x.raw,rawOK),'计算数据或选型')
  if(built)verify(K.fields.every(f=>x.raw[f.id]!=null&&x.raw[f.id]!==''),'已生成零件参数')
  for(const k of ['assisted','seen','tries','drafts']){
   const check=k==='drafts'?string:k==='tries'?count:flag
   verify(optional(x[k],obj=>mapOf(obj,(v,id)=>known(id)&&check(v))),'计算与草稿记录')
  }
  verify(optional(x.demo,flag)&&optional(x.grp,validGroup)&&optional(x.version,v=>v===1||v===2),'生成信息')
  const t=built?x.task:task
  verify(validTask(t)&&matchesGroup(t,x.grp),'设计工况与题目组号')
  for(const [id,draft] of Object.entries(x.drafts||{})){
   const v=evalExpr(draft),raw=x.raw[id]
   verify(fields[id].kind!=='pick'&&(v===null?raw==='':raw!=null&&raw!==''&&+v===+raw),'算式与计算结果')
  }
  if(!built)verify(optional(x.taskDrafts,obj=>mapOf(obj,(v,k)=>{
   if(x.grp||!string(v)||!Object.hasOwn(ranges,k))return false
   const [lo,hi]=ranges[k]
   return !num(+v)||+v<lo||+v>hi
  })),'工况草稿')
  if(built&&x.version===2)verify(K.steps.every(st=>K.stepState(st.n,t,x.raw).done),'生成时的计算数据')
  try{
   const r=K.derive(t,x.raw)
   const checks=K.checks(r)
   if(built)risks=checks.filter(c=>num(c.sf)&&c.sf>=0).sort((a,b)=>a.sf-b.sf)
   if(built&&preview){
    // 旧版的计算口径可能不同，不要求旧答卷在新规则下全对。
    const g=G.layout(t,x.raw),parts=G.build(g)
    try{if(!parts.length||parts.some(p=>p.solid.isEmpty()||p.solid.status()!=='NoError'))throw Error()}
    finally{G.free(parts)}
   }
  }catch{verify(false,built?'三维零件或设计参数':'计算参数')}
 }
 verify(record(s),'进度')
 // 旧版教师工具在工况超表时可能把空缺参考值写为占位符。仅清理旧版未生成的参考输入。
 if(s.demo&&s.drafts===undefined&&record(s.raw)){
  for(const [id,v] of Object.entries(s.raw))if(known(id)&&['—','undefined','NaN'].includes(v))s.raw[id]=''
 }
 table(s,false)
 if(s.built!=null)table(s.built,true)
 verify(optional(s.rev,count)&&optional(s.err,count)&&optional(s.once,flag)&&optional(s.sum,string),'统计与小结')
 verify(s.sig==null||mapOf(s.sig,string),'零件记录')
 verify(s.clash==null||Array.isArray(s.clash)&&s.clash.every(x=>Array.isArray(x)&&string(x[0])&&string(x[1])&&num(x[2])),'干涉记录')
 const note=replayAssembly(s,Y,verify,legacy)
 if(note)notices.push('方案'+n+' '+note+'。')
 verify(s.built||(!s.done.length&&!s.log.length&&!s.test&&!s.load),'装配与生成记录')
 verify(s.test==null||validTest(s.test)&&s.done.length===Y.steps.length,'额定试车记录')
 verify(s.load==null||s.test&&validLoad(s.load),'负载试验记录')
 verify(optional(s.attempts,a=>Array.isArray(a)&&a.every(x=>record(x)&&num(x.t)&&string(x.guess)&&((x.stop==null&&x.first==null)||validLoad(x)))),'负载预判记录')
 const names=new Set(risks.map(x=>x.name))
 for(const a of [...(s.attempts||[]),...(s.load?[s.load]:[])]){
  verify((!a.guess||names.has(a.guess))&&optional(a.previousAssembly,flag),'负载预判选项')
  if(a.first!=null){
   verify(names.has(a.first),'负载限制项')
   if(s.built?.version===2)verify(a.first===risks[0].name&&Math.abs(a.stop-risks[0].sf)<1e-7,'负载试验结果')
  }
 }
 if(s.load&&s.built?.version===2)verify(s.attempts?.some(a=>!a.previousAssembly&&a.t===s.load.t&&a.guess===s.load.guess&&a.stop===s.load.stop&&a.first===s.load.first),'本次试验记录')
}

export function parseProgress(text,schemes,{preview=true,local=false}={}){
 let q
 try{q=JSON.parse(text)}catch{throw Error('进度文件无法解析，请选择完整的 JSON 文件。原进度已保留。')}
 requireValue(record(q)&&q.v===1,'版本')
 const legacy=q.assemblyVersion===undefined,notices=[]
 requireValue(legacy||q.assemblyVersion===2,'装配版本')
 if(q.scheme===undefined)q.scheme=1 // 早期版本只有一级方案
 if(q.other===undefined)q.other={}
 requireValue(Number.isInteger(q.scheme)&&Object.hasOwn(schemes,q.scheme)&&validTask(q.task)&&validGroup(q.grp),'题目或传动方案')
 requireValue(string(q.name)&&optional(q.gd,flag)&&optional(q.adv,flag),'姓名与显示设置')
 requireValue(optional(q.taskDrafts,obj=>mapOf(obj,(v,k)=>Object.hasOwn(ranges,k)&&string(v))),'工况草稿')
 requireValue(record(q.other)&&Object.keys(q.other).every(k=>k!==String(q.scheme)&&Object.hasOwn(schemes,k)),'备用方案编号')
 checkScheme(q,q.task,q.scheme,schemes,preview,legacy,notices)
 for(const [id,s] of Object.entries(q.other)){
  // 早期存档的工况由两种方案共用，首次切换后各自保存。
  requireValue(record(s)&&Object.keys(s).every(k=>schemeKeys.has(k)),'备用方案字段')
  if(s.task===undefined&&s.grp===undefined)Object.assign(s,{task:{...q.task},grp:q.grp,taskDrafts:{...q.taskDrafts}})
  requireValue(validTask(s.task)&&validGroup(s.grp),'备用方案的题目')
  checkScheme(s,s.task,+id,schemes,preview,legacy,notices)
 }
 q.assemblyVersion=2
 delete q.assemblyNotice
 if(notices.length)Object.defineProperty(q,'assemblyNotice',{value:'旧版进度已适配，原始日志保留。'+notices.join('')})
 if(!local){
  // 外来 JSON 只能新建作业，绝不接管源作业的文件名或修订序号。
  delete q.backupId;delete q.saveVersion;delete q.saveId
 }else{
  requireValue(optional(q.backupId,validID)&&optional(q.saveVersion,count)&&optional(q.saveId,validID),'作业编号')
 }
 return q
}

const token=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('')
function assignID(s){
 const name=(s.name||'减速器实训').replace(/[^一-龥a-zA-Z0-9_-]/g,'_').slice(0,32)
 s.backupId=name+'_'+(s.grp?'第'+s.grp+'组':'自定组')+'_'+token()
 s.saveVersion=0
}
function timeLabel(n){
 const d=new Date(n)
 return (d.toDateString()===new Date().toDateString()?'':d.toLocaleDateString()+' ')+d.toTimeString().slice(0,5)
}

// 每个文件使用独立进度。旧版共用的缓存只迁移到正式版，不复制到另两个主题。
export function createProgress({schemes,get,toast,dialog}){
 const key='reducer-lab-v2:'+location.pathname,legacy='reducer-lab-v1'
 const green=!/ · (苹果|宜家)版$/.test(document.title),prefix=key+'::copy:'
 const state=document.querySelector('#saveState')
 let base=null,restored={},saveT,bad=false,conflict='',blocked=false,storageOK=true
 const paint=(text,kind='')=>{state.textContent=text;state.dataset.kind=kind}
 const parse=data=>parseProgress(data,schemes)
 try{
  base=localStorage.getItem(key)
  const old=base==null&&green?localStorage.getItem(legacy):null
  if(base!=null||old!=null){
   try{
    restored=parseProgress(base??old,schemes,{preview:false,local:!old})
    paint(old?'已读取旧版进度':restored.savedAt?'已自动保存 · '+timeLabel(restored.savedAt):'已恢复本机进度','ok')
   }catch{blocked=true;paint('本机进度损坏，请导入备份','bad')}
  }
 }catch{storageOK=false;paint('无法读取本机进度','bad')}

 const listCopies=()=>{
  try{return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort().reverse()}catch{return []}
 }
 function storeCopy(k,label,data){
  try{
   localStorage.setItem(k,JSON.stringify({time:Date.now(),label,data}))
   return true
  }catch{return false}
 }
 function archive(label='重新生成前',payload=get()){
  const k=prefix+Date.now()+'-'+token()
  const ok=storeCopy(k,label,JSON.stringify(payload))
  if(ok){
   // 冲突副本需由学生自行下载或清除，不随重生成滚动删除。
   for(const old of listCopies().filter(x=>!x.endsWith('-冲突')).slice(6))localStorage.removeItem(old)
  }
  return ok
 }
 function canReplace(){
  try{
   if(conflict||localStorage.getItem(key)!==base){
    toast('其他页面已更新，请先下载本页进度，再刷新后操作。','bad')
    return false
   }
  }catch{} // 本机缓存不可用时仍允许手动导入或清空页面。
  return true
 }
 function clearHistory(){
  try{
   if(localStorage.getItem(key)!==base)return false
   for(const k of listCopies())localStorage.removeItem(k)
   if(green)localStorage.removeItem(legacy)
   blocked=false;conflict=''
   return true
  }catch{return false}
 }
 function showCopies(container){
  for(const k of listCopies()){
   let c
   try{c=JSON.parse(localStorage.getItem(k))}catch{continue}
   if(!c||!string(c.data))continue
   const btn=document.createElement('button')
   btn.type='button';btn.dataset.copy=k
   btn.textContent='下载'+c.label+' · '+new Date(c.time).toLocaleString()
   btn.onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([c.data],{type:'application/json'}))
    a.download='减速器实训_'+c.label+'_'+c.time+'.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),20000)
   }
   container.append(btn)
  }
  if(container.childElementCount){
   const note=document.createElement('p')
   note.className='mut';note.textContent='下载后可通过“导入进度”恢复。合计保留最近 6 份历史记录，冲突副本单独保存。重新开始会清除本机副本。'
   container.prepend(note)
  }
 }
 function current(data){
  if(conflict||blocked)return false
  try{return !storageOK||localStorage.getItem(key)===data}catch{return false}
 }
 const backup=directoryBackup({dialog,flush:()=>flushSave(true),current,showCopies,
  initial:restored.backupId?base:null,
  newFile:()=>{assignID(get());flushSave(true)}})
 function saveConflict(s){
  if(!conflict){
   conflict=prefix+Date.now()+'-'+token()+'-冲突'
   assignID(s)
   toast('其他页面已更新主进度。本页保留为冲突副本，请点“保存进度”下载，再刷新查看主进度。','bad')
  }
  backup.pause()
  const ok=storeCopy(conflict,'冲突副本',JSON.stringify(s))
  paint(ok?'已另存冲突副本，请下载':'进度冲突，请立即下载','bad')
 }
 function flushSave(force=false){
  if(!saveT&&force!==true)return
  const s=get()
  // 重新授权或手动核对时沿用已保存的修订号，不能让目录里的同版异稿被误判为旧版。
  if(!saveT&&storageOK&&base&&!blocked&&!conflict&&s.saveId){
   const previous=JSON.parse(base)
   if(previous.saveId===s.saveId&&previous.backupId===s.backupId){
    if(current(base))backup(base)
    else saveConflict(s)
    return
   }
  }
  clearTimeout(saveT);saveT=null
  if(!s.backupId)assignID(s)
  s.savedAt=Date.now();s.saveVersion=(s.saveVersion||0)+1;s.saveId=token()
  if(conflict)return saveConflict(s)
  const data=JSON.stringify(s)
  try{
   if(localStorage.getItem(key)!==base)return saveConflict(s)
   if(blocked){
    // 恢复前保留无法识别的原始内容。
    const raw=base??localStorage.getItem(legacy)
    if(!storeCopy(prefix+Date.now()+'-'+token(),'原始存档',raw))throw Error()
    blocked=false
   }
   localStorage.setItem(key,data)
   base=data;storageOK=true;bad=false
   paint('已自动保存 · '+timeLabel(s.savedAt),'ok')
  }catch{
   storageOK=false
   paint('本机保存失败，请下载备份','bad')
   if(!bad)toast('本机保存失败，请点击顶部“保存进度”下载备份。','bad')
   bad=true
  }
  backup(data)
 }
 function save(){
  if(!saveT&&!conflict){paint('正在保存…','busy');backup.pending()}
  clearTimeout(saveT);saveT=setTimeout(flushSave,200)
 }
 window.addEventListener('storage',e=>{
  if(e.key!==key||conflict||e.newValue===base||localStorage.getItem(key)===base)return
  let previous,next
  try{previous=base&&JSON.parse(base);next=e.newValue&&JSON.parse(e.newValue)}catch{}
  // 极近的同时写入可能都通过了写前检查，保留自己的版本供恢复。
  if(saveT||previous?.saveId&&next?.saveVersion===previous.saveVersion&&next.saveId!==previous.saveId){
   clearTimeout(saveT);saveT=null;saveConflict(get())
  }else{
   backup.pause()
   paint('其他页已更新，请刷新','bad')
  }
 })
 window.addEventListener('pagehide',flushSave)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave()})
 return {restored,parse,save,flushSave,archive,clearHistory,canReplace}
}
