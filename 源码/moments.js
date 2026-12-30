// 本表沿用 derive 的控制截面、转矩与折算系数。M 内部单位 N·mm，T 内部单位 N·m。
export function sections(r,two){
 const c=r.c
 const a=two?[
 ['高速轴 · 小齿轮','R<sub>Ⅰ</sub> × l<sub>Ⅰ</sub>',r.RH,r.xH,r.MH,r.T1,c.dH4,r.seH],
 ['中间轴 · z₂','R<sub>A</sub> × l<sub>A</sub>',r.RA,r.xA,r.MA,r.T2,c.dM2,r.seA],
 ['中间轴 · z₃','R<sub>B</sub> × l<sub>B</sub>',r.RB,r.xB,r.MB,r.T2,c.dM3,r.seB],
 ['低速轴 · 大齿轮','R<sub>Ⅲ</sub> × l<sub>Ⅲ</sub>',r.RL,r.xL,r.ML,r.T3,c.dL4,r.seL]
 ]:[
 r.direct?['高速轴 · 小齿轮','Fₙ × (LⅠ / 4)',r.Fn,r.LH/4,r.MH,r.T1,c.dH4,r.seH]:['高速轴 · 近带轮轴颈','F<sub>Q</sub> × l<sub>Q</sub>',r.FQ,r.lq,r.MH,r.T1,c.dH3,r.seH],
 ['低速轴 · 齿轮','Fₙ × (LⅡ / 4)',r.Fn,r.LL/4,r.ML,r.T2,c.dL4,r.seL]]
 return a.map(([name,form,F,l,m,T,d,se])=>({name,form,F,l,M:m/1000,T,d,se,Me:Math.hypot(m/1000,0.6*T)}))
}
export function moments(r,two){
 const rows=sections(r,two),n=v=>v.toFixed(2)
 const title='<h2>各轴关键截面的弯矩与扭矩</h2>'
 if(rows.some(x=>![x.F,x.l,x.M,x.T,x.d,x.se,x.Me].every(v=>Number.isFinite(v)&&v>0)))return title+'<p>请先补全传动参数、轴径、轴承和箱体布置，再查看截面计算。</p>'
 return '<section class="moment">'+title+`
 <p>按设计工况计算。表中弯矩 M 取绝对值，按横向力与力臂的乘积计算，轴传递的扭矩 T = 9550 P / n，其中 P 用 kW，n 用 r/min。下表按未舍入的设计参数复算。</p>
 <table><thead><tr><th>校核截面</th><th>弯矩计算</th><th>代入（N × mm）</th><th>M（N·m）</th><th>T（N·m）</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${x.name}</td><td>${x.form}</td><td>${n(x.F)} × ${n(x.l)}</td><td>${n(x.M)}</td><td>${n(x.T)}</td></tr>`).join('')}</tbody></table>
 <p>${two?'高速轴和低速轴取齿轮近侧支反力及其至齿宽中点的距离。中间轴 A、B 端分别靠近 z₂、z₃，合反力由切向与径向分量合成。两齿轮之间传递同一扭矩，分别校核两端截面。':r.direct?'两轴均按齿轮居中、联轴器仅传递扭矩计算。':'高速轴取带轮悬臂载荷在近端轴承处的弯矩。低速轴按齿轮载荷作用于两支点中间计算。'} 力与长度相乘后除以 1000，换算为 N·m。</p>
 <h3>弯扭合成校核</h3>
 <p>当量弯矩 Mₑ = √[M² + (0.6T)²]。截面直径 d 取 mm，合成应力 σₑ = 1000 Mₑ / (0.1 d³)，许用应力与校核结论见第 6 步。</p>
 <table><thead><tr><th>校核截面</th><th>d（mm）</th><th>0.6T（N·m）</th><th>Mₑ（N·m）</th><th>σₑ（MPa）</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${x.name}</td><td>${x.d}</td><td>${n(.6*x.T)}</td><td>${n(x.Me)}</td><td>${n(x.se)}</td></tr>`).join('')}</tbody></table></section>`
}
