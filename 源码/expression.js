// 录入和恢复进度共用一种算式语法，逐项读完才能得到数值。
export function evalExpr(source){
 const s=String(source).trim().replace(/×/g,'*').replace(/÷/g,'/').replace(/（/g,'(').replace(/）/g,')')
  .replace(/−/g,'-').replace(/，/g,'.').replace(/sqrt/gi,'√').replace(/pi/gi,'π').replace(/\*\*/g,'^')
 if(!s||s.length>512)return null
 if(/^-?\d*\.?\d+$/.test(s))return Number.isFinite(+s)?s:null
 let i=0
 const next=()=>{while(i<s.length&&/\s/.test(s[i]))i++;return s[i]}
 const take=c=>{if(next()===c){i++;return true}return false}
 function atom(){
  if(take('(')){const v=plus();return take(')')?v:NaN}
  if(take('π'))return Math.PI
  if(take('√')||take('S'))return Math.sqrt(atom())
  const n=s.slice(i).match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i)
  if(!n)return NaN
  i+=n[0].length
  return Number.isFinite(+n[0])?+n[0]:NaN
 }
 function power(){
  if(take('-'))return -power()
  if(take('+'))return power()
  const v=atom()
  return take('^')?v**power():v
 }
 function mul(){
  let v=power()
  while(Number.isFinite(v)){
   if(take('*'))v*=power()
   else if(take('/'))v/=power()
   else break
  }
  return v
 }
 function plus(){
  let v=mul()
  while(Number.isFinite(v)){
   if(take('+'))v+=mul()
   else if(take('-'))v-=mul()
   else break
  }
  return v
 }
 const v=plus()
 return i===s.length&&Number.isFinite(v)?String(+v.toPrecision(6)):null
}
