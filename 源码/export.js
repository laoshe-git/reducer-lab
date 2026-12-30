const table=new Uint32Array(256).map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0})
const crc=b=>{let c=0xffffffff;for(let i=0;i<b.length;i++)c=table[(c^b[i])&255]^(c>>>8);return (c^0xffffffff)>>>0}
// 只存储不压缩的 ZIP，文件名 UTF-8
export function zip(files){let out=[],cd=[],off=0,en=new TextEncoder()
 for(let [n,d] of files){let nb=en.encode(n),c=crc(d),h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,0x5c98,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nb.length,true)
  let q=new DataView(new ArrayBuffer(46));q.setUint32(0,0x02014b50,true);q.setUint16(4,20,true);q.setUint16(6,20,true);q.setUint16(8,0x800,true);q.setUint16(14,0x5c98,true);q.setUint32(16,c,true);q.setUint32(20,d.length,true);q.setUint32(24,d.length,true);q.setUint16(28,nb.length,true);q.setUint32(42,off,true)
  out.push(new Uint8Array(h.buffer),nb,d);cd.push(new Uint8Array(q.buffer),nb);off+=30+nb.length+d.length}
 let cs=cd.reduce((s,x)=>s+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true)
 let all=[...out,...cd,new Uint8Array(e.buffer)],r=new Uint8Array(all.reduce((s,x)=>s+x.length,0)),p=0;for(let x of all){r.set(x,p);p+=x.length}return r}
export function stl(m){let n=m.triVerts.length/3,b=new DataView(new ArrayBuffer(84+50*n)),v=m.vertProperties,k=m.numProp;b.setUint32(80,n,true)
 for(let i=0,o=84;i<n;i++,o+=50){let p=[0,1,2].map(j=>{let a=m.triVerts[i*3+j]*k;return [v[a],v[a+1],v[a+2]]}),u=[0,1,2].map(j=>p[1][j]-p[0][j]),w=[0,1,2].map(j=>p[2][j]-p[0][j]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...c)||1
  ;[c.map(x=>x/l),...p].forEach((q,a)=>q.forEach((x,j)=>b.setFloat32(o+a*12+j*4,x,true)))}
 return new Uint8Array(b.buffer)}
