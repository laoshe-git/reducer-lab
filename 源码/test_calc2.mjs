// 二级方案计算核对。中间轴用空间矢量平衡独立求解，不使用 calc2.js 里的公式
import {derive,reference,checks,fields,stepState} from './calc2.js'
import {groups} from './data.js'
let bad=0;const near=(n,a,b,t=.005)=>{if(!(Math.abs(a-b)<=Math.abs(b)*t)){bad++;console.log('不符',n,a,b)}}
const X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],add=(...v)=>v.reduce((p,q)=>p.map((x,i)=>x+q[i])),mul=(v,k)=>v.map(x=>x*k),len=v=>Math.hypot(...v)
for(let [i,[F,v,D]] of groups.entries()){
 let t={F,v,D},c=reference(t),r=derive(t,c),ck=checks(r).filter(x=>x.bad),st=[1,2,3,4,5,6].every(n=>stepState(n,t,c).done),miss=fields.filter(x=>!c[x.id]||/undef|NaN|—/.test(c[x.id])).map(x=>x.id)
 if(!st||miss.length||ck.some(x=>x.lv!=='tip'))bad++
 // 功率从电动机到滚筒：连乘效率应等于有效功率
 const nm=r.motor.n,Pw=F*v/1000,Pd=Pw/(.99*.99*.99**3*.97*.97*.96),z=k=>+c[k],n2=nm*z('z1')/z('z2'),n3=n2*z('z3')/z('z4')
 near('P3 到滚筒',r.P3*.99*.99*.96,Pw);near('n3',r.n3,n3);near('T3 功率关系',r.T3*n3/9550,r.P3)
 // 转矩链：每级 T 出 = T 进·u·η
 near('T2',r.T2,r.T1*z('z2')/z('z1')*.99*.97);near('T3',r.T3,r.T2*z('z4')/z('z3')*.99*.97)
 // 中间轴：轴线沿 y，B 支点在原点，z3 在 lB，z2 在 L−lA。力按齿面实际作用方向给出
 const L=+c.b1+ +c.D4+ +c.b3+2*(+c.D2)+2*(+c.D3)+r.bM.B,lA=r.bM.B/2+ +c.D3+ +c.D2+c.b1/2,lB=r.bM.B/2+ +c.D3+ +c.D2+c.b3/2,rr2=c.m1*c.z2/2,rr3=c.m2*c.z3/2,T2=r.T2*1000,tan=Math.tan(Math.PI/9)
 const F2=2*r.T1*1000/(c.m1*c.z1),F3=T2/rr3 // z2 在 −x 侧啮合，z3 在 +x 侧啮合
 const p2=[-rr2,L-lA,0],p3=[rr3,lB,0],f2=[F2*tan,0,F2],f3=[-F3*tan,0,F3]
 const My=X(p2,f2)[1]+X(p3,f3)[1];near('中间轴转矩平衡（含效率损失）',-X(p2,f2)[1]*.99*.97,X(p3,f3)[1],.006);if(Math.abs(My)>.05*T2)bad++
 const M=add(X(p2,f2),X(p3,f3)),RA=[M[2]/L,0,-M[0]/L] // 对 B 点取矩：A 点支反力 (Rx,Rz)，L×R 平衡 M
 const chk=add(X([0,L,0],RA),[M[0],0,M[2]]);if(len(chk)>1){bad++;console.log('力矩未平衡',chk)}
 const RB=mul(add(f2,f3,RA),-1);near('RA',r.RA,len(RA));near('RB',r.RB,len(RB))
 const mB=len(X([0,lB,0],RB)),se=Math.hypot(mB,.6*T2)/(.1*c.dM3**3);near('seB',r.seB,se)
 near('寿命',r.LhM,1e6/60/n2*(r.bM.C*1000/1.2/Math.max(len(RA),len(RB)))**3,.02)
 near('e',r.e23,c.m2*(+c.z3+ +c.z4)/2-c.m1*(+c.z2+2)/2-c.dL4/2,.001)
 console.log(i+1,st?'通过':'未过',c.motor,`${c.z1}/${c.z2} m${c.m1}  ${c.z3}/${c.z4} m${c.m2}`,'RA',r.RA.toFixed(0),'RB',r.RB.toFixed(0),'σe',r.seB.toFixed(1),'e',r.e23.toFixed(1),'v误差',(r.ev*100).toFixed(1)+'%',miss.join(),ck.map(x=>x.lv+':'+x.name).join(' '))}
console.log(bad?'有 '+bad+' 处不符':'全部相符');process.exit(bad?1:0)
