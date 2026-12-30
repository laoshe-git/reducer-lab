// 目录句柄仅保存在本浏览器，进度文件不包含目录权限。
export function directoryBackup({dialog,flush,current,showCopies,initial,newFile}){
 const button=document.querySelector('#folder'),supported=typeof window.showDirectoryPicker==='function'
 let dirty=false,dir,db,latest=initial,active=false,writing=false,version=0,remembered=false,detail='',file='',status=''
 const mode={mode:'readwrite'}
 const key=location.pathname
 // 每个页面仅记录上次确认过的目录文件摘要，刷新后仍可区分落后的备份与外部修改。
 const syncKey='reducer-folder-digest:'+key
 let sessionDigest
 const digest=async text=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))))
 function synced(){
  try{return localStorage.getItem(syncKey)||sessionDigest}catch{return sessionDigest}
 }
 function remember(hash){
  sessionDigest=hash
  try{localStorage.setItem(syncKey,hash)}catch{} // 关闭后丢失凭据时拒绝覆盖未知版本。
 }
 function paint(label,kind='',note=''){
  status=label;detail=note
  button.dataset.state=kind
  button.querySelector('span').textContent=label
  button.title=['设置自动保存目录',dir?.name,file,note].filter(Boolean).join(' · ')
  const info=document.querySelector('#folderInfo')
  if(info)info.textContent=[dir?'目录　'+dir.name:'尚未选择目录',file?'文件　'+file:'',status,detail,dir&&!remembered?'此目录仅在本次打开时有效。':''].filter(Boolean).join('\n')
 }
 async function storage(handle,read=false){
  if(!db)db=await new Promise((resolve,reject)=>{
   const r=indexedDB.open('reducer-folders',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('dirs')
   r.onerror=()=>reject(r.error);r.onsuccess=()=>resolve(r.result)
  })
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('dirs',read?'readonly':'readwrite'),s=tx.objectStore('dirs')
   const r=read?s.get(key):handle?s.put(handle,key):s.delete(key)
   tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)
  })
 }
 let fileConflict=false
 async function writeVersion(target,data,rev){
  const q=JSON.parse(data)
  const valid=()=>rev===version&&active&&current(data)
  const write=async()=>{
   if(!valid())return
   file=q.backupId+'.json'
   const hash=await digest(data)
   const handle=await target.getFileHandle(file,{create:true})
   const existing=await handle.getFile()
   if(existing.size){
    const text=await existing.text()
    if(text===data){if(valid())remember(hash);return}
    let stored
    try{stored=JSON.parse(text)}catch{}
    // 版本号会随本机编辑增长，较低的版本号本身不足以证明可以覆盖。
    if(stored?.backupId!==q.backupId||!Number.isSafeInteger(stored.saveVersion)||stored.saveVersion>=q.saveVersion||await digest(text)!==synced()){
     throw new Error('fileConflict')
    }
   }
   if(!valid())return
   const stream=await handle.createWritable()
   try{
    await stream.write(data)
    if(!valid())return await stream.abort()
    await stream.close()
    remember(hash)
   }catch(e){await stream.abort().catch(()=>{});throw e}
  }
  if(navigator.locks)await navigator.locks.request('reducer-file-'+q.backupId,write)
  else await write()
 }
 async function drain(){
  if(!active||writing||!latest)return
  writing=true
  while(active&&latest){
   const data=latest,rev=version,target=dir
   latest=null
   paint('目录保存中','busy')
   try{
    await writeVersion(target,data,rev)
    if(rev===version&&!dirty&&!latest&&current(data))paint('目录已保存','ok','最近核对　'+new Date().toLocaleTimeString())
   }catch(e){
    if(rev!==version)continue
    active=false
    if(e.message==='fileConflict'){
     fileConflict=true
     paint('目录版本冲突','bad','原文件已保留。请检查目录中的进度，或选择“另存新文件”保留两份。')
     if(document.querySelector('dialog[open] #folderInfo'))settings()
    }else paint(e.name==='NotAllowedError'?'目录需授权':'目录写入失败','bad','请检查目录权限和可用空间，重新授权或更换目录。')
   }
  }
  writing=false
 }
 function enqueue(data){dirty=false;latest=data;drain()}
 enqueue.pending=()=>{dirty=true;if(active)paint('目录保存中','busy')}
 enqueue.pause=()=>{
  version++;active=false;latest=null
  if(dir)paint('目录已暂停','bad','其他页面已更新。请先下载本页进度，再刷新查看主进度。')
 }
 function activate(){fileConflict=false;active=true;flush()}
 async function restore(){
  if(!supported)return
  const rev=version
  try{
   const saved=await storage(null,true)
   if(!saved||version!==rev)return
   const allowed=await saved.queryPermission(mode)==='granted'
   if(version!==rev)return
   dir=saved;remembered=true;active=allowed
   if(!allowed)paint('目录需授权','bad','请点击“重新授权”恢复目录备份。')
   else{paint('目录已连接','','尚未核对当前作业。');drain()}
  }catch{if(rev===version)paint('设置自动保存目录','','无法恢复目录设置，请重新选择。')}
 }
 function settings(){
  dialog('设置自动保存目录',`<p>每份网页独立保存，跨版本可通过“保存进度”和“导入进度”转移。浏览器会继续保存进度。选择文件夹后，平台还会把两种方案写入同一份 JSON 文件，后续修改自动更新。</p>
  <div id="folderInfo" role="status"></div><div class="col" id="progressCopies"></div>
  ${supported?`<div class="row"><button class="main" id="chooseDir">${dir?'更换目录':'选择文件夹'}</button>${dir?`<button id="resumeDir">${fileConflict?'另存新文件':active?'立即备份':'重新授权'}</button><button id="stopDir">停用目录备份</button>`:''}</div>
  <p class="mut">重新开始或导入时会新建备份，保留原文件。关闭前请等顶部显示“目录已保存”。在公共电脑上，离开前请停用目录备份。</p>`:'<p>此浏览器不支持直接写入文件夹。请用桌面版 Chrome 或 Edge 打开，或点击“保存进度”下载文件。</p>'}`,'folderDialog')
  paint(status,button.dataset.state,detail)
  showCopies(document.querySelector('#progressCopies'))
  if(!supported)return
  document.querySelector('#chooseDir').onclick=async()=>{
   try{
    const picked=await window.showDirectoryPicker(mode)
    if(await picked.requestPermission(mode)!=='granted')throw Error()
    version++;dir=picked;file='';remembered=false
    activate();settings()
    try{await storage(picked);if(dir===picked){remembered=true;paint(status,button.dataset.state,detail)}}catch{}
   }catch(e){if(e.name!=='AbortError')document.querySelector('#folderInfo').textContent+='\n未能启用所选目录，请允许读写或选择其他文件夹。'}
  }
  if(!dir)return
  document.querySelector('#resumeDir').onclick=async()=>{
   try{if(await dir.requestPermission(mode)!=='granted')throw Error();if(fileConflict){version++;active=true;fileConflict=false;newFile()}else activate();settings()}
   catch{active=false;paint('目录需授权','bad','未获得写入权限，请重新授权或更换目录。')}
  }
  document.querySelector('#stopDir').onclick=async()=>{
   version++;active=false;fileConflict=false;dir=null;file='';latest=null;remembered=false
   paint('设置自动保存目录','','已停用，原文件保留。');settings()
   try{await storage(null)}catch{paint('目录已暂停','bad','无法清除目录设置，重开后请检查。')}
  }
 }
 status='设置自动保存目录'
 button.onclick=settings
 restore()
 return enqueue
}
