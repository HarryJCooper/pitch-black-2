/* Holds a traced echo against a room that can be worked out exactly.
     node compare.cjs                      the room, the places, and what is right there
     node compare.cjs mine.f32 PLACE       one channel, 48 kHz, 32-bit floats, time 0 when the sound is made, a sound 1 m away arriving as 1
     node compare.cjs mine.f32 PLACE 4     the same with four channels interleaved: W, X, Y, Z (X right, Y up, Z behind, each W times the direction it comes FROM)
     node compare.cjs test                 tries itself on the exact answer, on noise with the right power, and on three wrong ones
   The tracer has to have flat walls (no scattering) and no loss in the air, because the exact room has neither. A bounce leaves the given share of PRESSURE, so its square of power.
   What is right is the power of every bounce added up, which is what a tracer that counts power gives. A real response also has bounces that meet in step, so below about 500 Hz a step can be a few dB out and still be right. An echo built from bands also loses a decibel or two where they meet. The margins allow for both */
'use strict';
const E=require('./exact.cjs'),fs=require('fs'),R=48000,C=343,T=.6,STEP=.02,N=Math.round(T/STEP),BANDS=['250 Hz','1 kHz','4 kHz'];
const w=(a,b,c)=>[a,b,c],room={x:[0,14],y:[0,4.1],z:[0,10],walls:{x0:w(.92,.9,.8),x1:w(.92,.9,.8),y0:w(.9,.8,.6),y1:w(.8,.7,.6),z0:w(.92,.9,.8),z1:w(.85,.8,.7)}},src={x:3.3,y:1.5,z:2.7};
const places={near:{x:5.2,y:1.6,z:3.9},middle:{x:9.3,y:1.7,z:6.9},corner:{x:13.2,y:1.6,z:9.3}};
const F=[0,1,2].map(b=>E.filter3([0,1,2].map(k=>k===b?1:0))),
  /* below the lowest rooms' own notes every bounce adds up in step, 17 dB over their power, where no tracer counts and no earphone plays. Everything measured goes through this first */
  hp=x=>{const w0=2*Math.PI*150/R,al=Math.sin(w0)/1.41421,c=Math.cos(w0),n=1+al;let y=Float64Array.from(x);for(let k=0;k<2;k++){let a=0,b=0,p=0,q=0;y=y.map(v=>{const o=((1+c)/2*v-(1+c)*a+(1+c)/2*b+2*c*p-(1-al)*q)/n;b=a;a=v;q=p;p=o;return o})}return y},
  size=F.map(f=>{const z=new Float64Array(4800);z.set(f);return hp(z).reduce((s,v)=>s+v*v,0)}),dB=v=>10*Math.log10(Math.max(v,1e-20)),mid=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
let all;function truth(p){all||=E.images(room,src,T);const e=[0,1,2].map(()=>new Float64Array(N)),dir=[...Array(N)].map(()=>[0,0,0]),first=[];
  for(const m of all){const d=[m.x-p.x,m.y-p.y,m.z-p.z],r=Math.hypot(...d),k=Math.floor(r/C/STEP);if(k>=N)continue;for(let b=0;b<3;b++)e[b][k]+=(m.g[b]/r)**2;const v=(m.g[1]/r)**2;for(let c=0;c<3;c++)dir[k][c]+=v*d[c]/r;first.push([r/C*1000,m.g[1]/r,m.id])}
  return{e,dir,first:first.sort((a,b)=>a[0]-b[0]).slice(0,8)}}
/* time to fall 60 dB, from the slope between 5 and 25 dB down of what is still to come */
function decay(e){const s=new Float64Array(N+1);for(let i=N-1;i>=0;i--)s[i]=s[i+1]+e[i];let a,b,c,d;for(let i=0;i<N;i++){const v=dB(s[i]/s[0]);if(a===undefined&&v<=-5){a=i;c=v}if(v<=-25){b=i;d=v;break}}return b===undefined?NaN:60*(b-a)*STEP/(c-d)}
function measured(ch){const chs=ch.map(hp),y=F.map(f=>{const o=new Float64Array(ch[0].length);for(let i=0;i<o.length;i++){let v=0;for(let k=0;k<f.length;k++){const j=i-k+f.delay;if(j>=0&&j<o.length)v+=f[k]*ch[0][j]}o[i]=v}return hp(o)});
  const e=y.map((o,b)=>{const s=new Float64Array(N);for(let i=0;i<o.length;i++){const k=Math.floor(i/R/STEP);if(k<N)s[k]+=o[i]**2/size[b]}return s});
  const dir=ch.length>3&&[...Array(N)].map((_,k)=>{const v=[0,0,0];for(let i=Math.round(k*STEP*R);i<Math.min(ch[0].length,(k+1)*STEP*R);i++)for(let c=0;c<3;c++)v[c]+=chs[0][i]*chs[c+1][i];return v});return{e,dir}}
function compare(ch,p,say=console.log){const t=truth(p),m=measured(ch),from=t.e[1].findIndex(v=>v>0),out=[];let good=true;
  for(let b=0;b<3;b++){const all=[];for(let k=from;k<N;k++)all.push(dB(m.e[b][k])-dB(t.e[b][k]));const lvl=mid(all),sp=mid(all.map(v=>Math.abs(v-lvl))),first=all[0],a=decay(t.e[b]),q=decay(m.e[b]),ok=Math.abs(lvl)<(b?1.5:3)&&sp<(b?1.5:2.5)&&Math.abs(q/a-1)<(b?.15:.25);good&&=ok;out.push({lvl,sp,q,a,ok});
    say(`${ok?'ok   ':'WRONG'} ${BANDS[b].padEnd(6)} loudness ${lvl.toFixed(1)} dB out, first 20 ms ${first.toFixed(1)}, shape ${sp.toFixed(1)}; dies away in ${q.toFixed(2)} s, should be ${a.toFixed(2)}`)}
  if(m.dir){const d=[];for(let k=from;k<Math.min(N,from+5);k++){const A=t.dir[k],B=m.dir[k],n=Math.hypot(...A)*Math.hypot(...B);d.push(Math.acos(Math.max(-1,Math.min(1,(A[0]*B[0]+A[1]*B[1]+A[2]*B[2])/n)))*57.3)}const ok=d[0]<15;good&&=ok;say(`${ok?'ok   ':'WRONG'} direction, in degrees out, in each of the first five 20 ms: ${d.map(v=>v.toFixed(0)).join(' ')}`)}
  return{good,out}}
module.exports={room,src,places,truth,compare};
if(require.main===module){const [f,name,n]=process.argv.slice(2);
  if(!f){console.log('room',JSON.stringify(room),'\nshare of pressure left by a bounce at 250 Hz, 1 kHz and 4 kHz\nsound at',JSON.stringify(src));for(const [k,p] of Object.entries(places)){const t=truth(p);console.log(`\n${k} ${JSON.stringify(p)} dies away in ${t.e.map(e=>decay(e).toFixed(2)).join(', ')} s`);for(const [ms,a,id] of t.first)console.log(`  ${ms.toFixed(2)} ms  ${a.toFixed(4)} at 1 kHz  ${id==='0'?'the sound itself':id}`)}}
  else if(f==='test'){let s=7;const rnd=()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296*2-1},no=[];const quiet=()=>{};
    for(const [k,p] of Object.entries(places)){const r=E.response(room,src,p,T),x=[r.W,r.X,r.Y,r.Z],t=truth(p),run=(what,ch,want)=>{console.log(`\n${k}: ${what}`);const g=compare(ch,p).good;if(g!==want)no.push(k+' '+what)};
      run('the exact answer',x,true);
      const noise=new Float32Array(T*R);for(let b=0;b<3;b++){const z=Float64Array.from(noise,(_,i)=>rnd()*Math.sqrt(3*t.e[b][Math.min(N-1,Math.floor(i/R/STEP))]/(STEP*R)));for(let i=0;i<noise.length;i++){let v=0;for(let q=0;q<F[b].length;q++){const j=i-q+F[b].delay;if(j>=0&&j<z.length)v+=F[b][q]*z[j]}noise[i]+=v}}
      run('noise with the right power',[noise],true);
      run('WRONG on purpose, 3 dB loud',x.map(c=>c.map(v=>v*1.41)),false);
      run('WRONG on purpose, dies away too soon',x.map(c=>c.map((v,i)=>v*Math.exp(-i/R*1.5))),false);
      run('WRONG on purpose, left and right swapped',[x[0],x[1].map(v=>-v),x[2],x[3]],false)}
    console.log(no.length?'\nNOT TOLD APART: '+no.join(' | '):'\nright and wrong all told apart');process.exit(no.length?1:0)}
  else{const b=fs.readFileSync(f),a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+(b.length&~3))),q=+(n||1);const ch=[...Array(q)].map((_,c)=>Float32Array.from({length:a.length/q|0},(_,i)=>a[i*q+c]));process.exit(compare(ch,places[name||'middle']).good?0:1)}}
