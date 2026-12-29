// does the way the game points ever go round in circles or hold you at a wall? Every map in the game, its own route and walking.  walls3.cjs GAME MAPS LIMIT
const fs=require('fs'),vm=require('vm');const [,,GD,MF,LIM]=process.argv;const G=fs.readFileSync(GD+'/game.js','utf8');
const lit=(t,i)=>{let d=0,q=null;for(let k=i;k<t.length;k++){const c=t[k];if(q){if(c==='\\')k++;else if(c===q)q=null}else if('\'"`'.includes(c))q=c;else if('[{('.includes(c))d++;else if(']})'.includes(c)&&--d===0)return t.slice(i,k+1)}};
const grab=n=>{const i=G.indexOf('function '+n+'('),p=lit(G,G.indexOf('(',i)),j=G.indexOf('{',G.indexOf('(',i)+p.length);return G.slice(i,j)+lit(G,j)};
let src=grab('acousticMap');if(LIM==='fix'){const a='for(let i=path.length-1;i>=0;i--)if(Math.hypot(path[i].x-me.x,path[i].z-me.z)>.65&&sight(me,path[i]))return path[i];';if(!src.includes(a))throw 1;src=src.replace(a,'for(let i=path.length-1;i>=0;i--)if(sight(me,path[i])){if(Math.hypot(path[i].x-me.x,path[i].z-me.z)>.2)return path[i];break;}')}
const ctx=vm.createContext({Math,Map,console});vm.runInContext('var me={x:0,z:0,h:0},S={},PB={};'+src,ctx);const me=ctx.me,M=JSON.parse(fs.readFileSync(MF));
let sd=1;const rnd=()=>(sd=sd*16807%2147483647)/2147483647,norm=a=>Math.atan2(Math.sin(a),Math.cos(a));let tot=0,badAll=0;const T0=Date.now();
for(const [n,w] of Object.entries(M)){if(!w.cover)continue;sd=11;const map=ctx.acousticMap(w.cover,[]),P=[];const X=w.cover.flatMap(r=>[r[0],r[1]]),Z=w.cover.flatMap(r=>[r[2],r[3]]);let k=0;while(P.length<200&&k++<8000){const x=Math.min(...X)+rnd()*(Math.max(...X)-Math.min(...X)),z=Math.min(...Z)+rnd()*(Math.max(...Z)-Math.min(...Z));if(map.clear(x,z))P.push([x,z])}
 let bad=[],N=0;const s0=Date.now();const goals=P.slice(0,6);for(const s of P)for(const g of [goals[N%6]]){N++;const goal={x:g[0],z:g[1]};me.x=s[0];me.z=s[1];me.h=rnd()*6;const v=2.9,dt=1/25;
  const p0=map.route(goal);let t=0;while(t<90&&Math.hypot(me.x-goal.x,me.z-goal.z)>2){t+=dt;const to=map.route(goal),a=norm(Math.atan2(to.x-me.x,-(to.z-me.z))-me.h);if(a<-.12)me.h-=1.75*dt;else if(a>.12)me.h+=1.75*dt;if(Math.abs(a)<.2){const dx=Math.sin(me.h)*v*dt,dz=-Math.cos(me.h)*v*dt;if(map.clear(me.x+dx,me.z+dz)){me.x+=dx;me.z+=dz}else{if(map.clear(me.x+dx,me.z))me.x+=dx;if(map.clear(me.x,me.z+dz))me.z+=dz}}}
  if(t>=90)bad.push([+me.x.toFixed(1),+me.z.toFixed(1)]);if(Date.now()-s0>12000)break}
 tot+=N;badAll+=bad.length;if(bad.length)console.log(n.padEnd(26),N,'walks',bad.length,'never arrive, stuck at',JSON.stringify(bad.slice(0,3)))}
console.log('ALL',tot,'walks,',badAll,'never arrive',LIM||'as shipped')
