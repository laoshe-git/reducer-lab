// 从模型 −y 向 +y 读取轴向位置。长度 mm，内力矩 N·m。
export function shaftData(r,two){
 const over=(b,h)=>r.Ls+27-r.c.D3-b?.B/2+h/2
 const H=two?over(r.bH,r.LcH):r.lq,L=over(r.bL,r.Lc)
 const h=two?r.LH-r.xH:r.LH/2,l=two?r.xL:r.LL/2
 const hi={name:'高速轴',labels:[two||r.direct?'输入联轴器':'大带轮','支点 1','小齿轮','支点 2'],
  x:[0,H,H+h,H+r.LH],t:[0,2],T:r.T1,
  m:two||r.direct?[0,0,r.MH/1000,0]:[0,-r.MH/1000,(r.Fn*r.LH/4-r.MH/2)/1000,0],
  note:two||r.direct?'输入联轴器只传递扭矩，横向力作用于小齿轮齿宽中点。':'按带轮压力与齿轮法向力同向的简化工况，跨内下挠为正，悬臂支点弯矩为负。'}
 const lo={name:'低速轴',labels:['支点 1','大齿轮','支点 2','输出联轴器'],
  x:[0,l,r.LL,r.LL+L],t:[1,3],T:two?r.T3:r.T2,m:[0,r.ML/1000,0,0],
  note:'扭矩由大齿轮传至输出联轴器。联轴器处忽略横向力，外伸段弯矩为零。'}
 if(!two)return [hi,lo]
 // B 靠近 z3，A 靠近 z2。径向反力须保留符号，不能直接线性插值合弯矩。
 const B=(r.Fr3*(r.LM-r.xB)-r.Fr1*r.xA)/r.LM,A=r.Fr3-r.Fr1-B
 const mid={name:'中间轴',labels:['支点 B','小齿轮 z₃','大齿轮 z₂','支点 A'],
  x:[0,r.xB,r.LM-r.xA,r.LM],t:[1,2],T:r.T2,m:[0,r.MB/1000,r.MA/1000,0],
  components:[[0,0],[r.RBt*r.xB/1000,B*r.xB/1000],[r.RAt*r.xA/1000,A*r.xA/1000],[0,0]],
  note:'两圆周力同向，两径向力反向。先分别求两平面弯矩，再逐点合成。动力从 z₂ 传至 z₃。'}
 return [hi,mid,lo]
}
export function bend(d,i,u){
 const mix=(a,b)=>a+(b-a)*u,c=d.components
 return c?Math.hypot(...c[i].map((v,k)=>mix(v,c[i+1][k]))):mix(d.m[i],d.m[i+1])
}
function plot(d,i,two){
 const {x,m,T,labels,t}=d,fmt=a=>a.toFixed(2).replace('-','−'),s=x.map(v=>158+v*666/x[3])
 const green='#006d66',amber='#994711',ink='#18373f',dim='#4c6468'
 const line=(x,y,a,b,c=dim,w=1,dash='')=>`<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash||'none'}"/>`
 const text=(x,y,v,c=ink,w=500,anchor='middle',sz=18)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${sz}" font-weight="${w}">${v}</text>`
 const min=Math.min(...m),max=Math.max(...m),k=86/(max-min),base=204+min*k,py=v=>base-v*k
 const path=(a,y,c)=>`<polygon fill="${c}" fill-opacity=".09" points="${a[0][0]},${y} ${a.map(p=>p.join(',')).join(' ')} ${a.at(-1)[0]},${y}"/><polyline fill="none" stroke="${c}" stroke-width="3.3" stroke-linejoin="round" points="${a.map(p=>p.join(',')).join(' ')}"/>`
 let svg=text(14,32,'轴向位置',ink,600,'start')+text(14,78,'x / mm',dim,400,'start')+line(s[0],49,s[3],49,ink,5)
 for(let j=0;j<4;j++){
  const p=s[j]
  svg+=line(p,53,p,333,'#8a9da1',1,'4 5')+text(p,28,labels[j],ink,600)+text(p,82,+x[j].toFixed(2),dim)
  svg+=labels[j].startsWith('支点')?`<path d="M${p} 49l-11 13h22Z" fill="white" stroke="${ink}" stroke-width="2"/>`:`<rect x="${p-7}" y="36" width="14" height="26" fill="${ink}"/>`
 }
 const signed=!two&&!i
 svg+=text(14,148,signed?'弯矩 M':'合弯矩 M',green,700,'start',20)+text(14,174,'N·m',dim,400,'start')+line(135,base,866,base)+text(888,base+6,0,dim)
 let pts=[[s[0],base]]
 for(let j=0;j<3;j++){
  for(let a=1;a<=60;a++)pts.push([s[j]+(s[j+1]-s[j])*a/60,py(bend(d,j,a/60))])
 }
 svg+=path(pts,base,green)
 for(let j=0;j<4;j++){
  if(!m[j])continue
  svg+=`<circle cx="${s[j]}" cy="${py(m[j])}" r="4.5" fill="${green}"/>`+text(s[j],py(m[j])+(m[j]<0?23:-10),fmt(m[j]),green,700)
 }
 if(min<0&&max>0){
  const u=-m[1]/(m[2]-m[1]),p=s[1]+u*(s[2]-s[1])
  svg+=`<circle cx="${p}" cy="${base}" r="4" fill="white" stroke="${green}" stroke-width="2"/>`
 }
 const [a,b]=t.map(j=>s[j])
 svg+=line(135,327,866,327)+text(888,333,0,dim)+text(14,282,'扭矩 |T|',amber,700,'start',20)+text(14,308,'N·m',dim,400,'start')
 svg+=path([[s[0],327],[a,327],[a,271],[b,271],[b,327],[s[3],327]],327,amber)+text((a+b)/2,261,fmt(T),amber,700)
 return `<section class="shaftPlot"><h3>${['Ⅰ','Ⅱ','Ⅲ'][i]}　${d.name} · 弯矩图与扭矩图</h3><svg role="img" aria-label="${d.name}弯矩图与扭矩图" viewBox="0 0 920 350" xmlns="http://www.w3.org/2000/svg">${svg}</svg><p>${d.note}${min<0&&max>0?' 弯矩过零点 x = '+fmt(x[1]-m[1]*(x[2]-x[1])/(m[2]-m[1]))+' mm。':''}</p></section>`
}
export function shaftPlots(r,two){
 const ds=shaftData(r,two)
 if(ds.some(d=>!d.x.every((x,i)=>Number.isFinite(x)&&(!i||x>d.x[i-1]))||!d.m.every(Number.isFinite)||!(d.T>0&&Number.isFinite(d.T))||Math.max(...d.m)===Math.min(...d.m)))return '<p>请补全或检查轴向尺寸、传动载荷和支承位置后再生成内力图。</p>'
 return `<div class="shaftSet"><h2>轴系内力图</h2><p>设计工况，按集中载荷和简支轴承计算。各轴从模型 −y 侧向 +y 侧读图，首个标记为原点。齿轮${two||r.direct?'和':'、带轮和'}联轴器取载荷作用中心。横向按尺寸比例绘制，纵向各图独立缩放，扭矩取绝对值。</p>${ds.map((d,i)=>plot(d,i,two)).join('')}</div>`
}
