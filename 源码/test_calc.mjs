import {derive,reference,checks,fields,calcOK,stepState} from './calc.js'
import {groups} from './data.js'
// 一级方案算例：给定全部选择，核对计算结果
const task={F:2000,v:1.5,D:220},c={motor:'Y112M-4',ib:2.8,d1:100,d2:280,a0:500,Ld:1640,zb:3,mat1:'40Cr调质',mat2:'45调质',z1:25,z2:99,K:1.4,phid:1,m:2.5,b2:63,b1:68,dH1:25,dH2:30,dH3:35,dH4:44,brgH:'6307',coup:'LX2',dL1:35,dL2:42,dL3:45,dL4:48,dL5:56,brgL:'6209',delta:8,bf:20,bs:16,be:12,D1:12,D2:12,D3:10,Db:40,oil:12,kP:'8×7',lP:45,kG:'14×9',lG:56,kC:'10×8',lC:50}
const r=derive(task,c),book={Pw:3,nw:130.2,eta:.867,Pd:3.46,itot:11.06,ig:3.95,n1:514.3,P1:3.32,T1:61.7,vb:7.54,L0:1613,ab:513,alpha:159.9,P0:1.77,zc:2.40,F0:165,FQ:973,sHp:518,d1min:56.6,a:155,sH:445,sF1:73,sF2:68,vg:1.68,n2:129.9,T2:234.5,dHmin:21.5,dLmin:33.6,Tca:352,delta0:4.9,df0:17.6,Ft:1973,Fr:718,RL:1050,spP:38.1,spG:51.7,spC:83.8,ev:-.003}
let bad=0
for(let [k,v] of Object.entries(book)){let ok=Math.abs(r[k]-v)<=Math.max(Math.abs(v)*.008,k==='ev'?.0006:0);if(!ok){bad++;console.log('不符',k,r[k],'应为',v)}}
console.log('一级方案算例核对',Object.keys(book).length,'项，不符',bad)
console.log('实际跨距 LH',r.LH,'悬臂',r.lq,'寿命',Math.round(r.LhH),'σeH',r.seH.toFixed(1),'σeL',r.seL.toFixed(1))
for(let [i,[F,v,D]] of groups.entries()){
 let t={F,v,D},c=reference(t),r=derive(t,c),ck=checks(r).filter(x=>x.bad),st=[1,2,3,4,5,6].every(n=>stepState(n,t,c).done)
 let miss=fields.filter(x=>c[x.id]===undefined||c[x.id]==='undefined'||c[x.id]==='NaN').map(x=>x.id)
 if(!st||miss.length||ck.some(x=>x.lv!=='tip'))bad++
 console.log(i+1,st?'通过':'未过',c.motor,`${c.d1}/${c.d2} L${c.Ld} z${c.zb}`,`m${c.m} ${c.z1}/${c.z2} a=${r.a}`,[c.dH1,c.dH2,c.dH3,c.dH4].join(),c.brgH,[c.dL1,c.dL2,c.dL3,c.dL4,c.dL5].join(),c.brgL,c.coup,'v误差',(r.ev*100).toFixed(1)+'%',miss.join(),ck.map(x=>x.lv+':'+x.name).join(' '))
}
process.exit(bad?1:0)
