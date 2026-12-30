// 按设计指导的原顺序分组，所有字段保留原有校核。
const names={
 1:[null,null,null,['材料与许用应力','齿数与初算直径','模数与几何尺寸','接触与弯曲强度','输出转速与扭矩'],['高速轴轴端','高速轴各段与轴承','低速轴与联轴器','低速轴各段与轴承'],['壁厚与螺栓','箱内间隙','箱底与油面','支点距与悬臂'],['齿轮受力','轴承载荷与寿命','弯扭合成','键连接']],
 2:[null,null,null,null,['高速轴与联轴器','高速轴各段与轴承','中间轴与轴承','低速轴与联轴器','齿轮与轴的间隙'],['壁厚与螺栓','箱内间隙','箱底与浸油深度','轴向尺寸与支点距'],['两级圆周力','中间轴支反力','轴承寿命','弯扭合成','键连接']]
}
names[3]=names[1]
names[2][2]=names[2][3]=names[1][3]
export function groups(s,n,guide){
 const titles=names[s][n]
 if(!titles)return null
 return guide[s][n].seq.flatMap(([,ids],i)=>{
 if(n===6&&i===titles.length-1)return (s===3?['高速轴联轴器键','大齿轮键','低速轴联轴器键']:s===1?['带轮键','齿轮键','联轴器键']:['高速轴联轴器键','高速级大齿轮键','低速级大齿轮键','低速轴联轴器键']).map((title,j)=>[title,ids.slice(j*3,j*3+3)])
 if(ids.length===9)return [[titles[i],ids.slice(0,4)],['低速轴各段与轴承',ids.slice(4)]]
 return [[titles[i],ids]]
 })
}
const help=new Set('dg1 dg2 d1_1 d2_1 d1_2 d2_2 Tca Ls LH LL Lin LM xA xB oil2 RB spG spC spM'.split(' '))
export const eligible=x=>x.kind==='calc'&&help.has(x.id)
export function assist(K,S,step){
 const r=K.derive(S.task,S.raw),out=[]
 for(const x of K.stepFields(step)){
 if(S.drafts?.[x.id]?.trim()||!eligible(x)||!Number.isFinite(r[x.key])||(S.raw[x.id]!=null&&S.raw[x.id]!==''&&!S.assisted?.[x.id]))continue
 const val=K.f(r[x.key],x.dec)
 if(S.raw[x.id]===val)continue
 S.raw[x.id]=val;(S.assisted??={})[x.id]=1;S.seen[x.id]=1;out.push(x.id)
 }
 return out
}
