/* Can he be found by walking towards his voice, and nothing else?   node stealth/tests/find.js [places] [walks]
   Every spot he goes to is taken from a whole run of the game, with where you stood when he got there. Then somebody who can't see turns to where his voice seems to come from, wrong by up to 20 degrees, takes a few steps, and slides along what is in the way.
   plain is his voice as it reaches you in life; lead is the engine's `guide`, for comparison. */
const fs=require('fs'),path=require('path'),vm=require('vm'),S=path.join(__dirname,'../site');
const ctx=vm.createContext({console,setTimeout,Math,Promise});
vm.runInContext(fs.readFileSync(path.join(S,'../../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);require('./traced')(ctx);
for(const f of ['world.js','game.js','levels.js'])vm.runInContext(fs.readFileSync(path.join(S,f),'utf8').replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
vm.runInContext('globalThis.W=W;globalThis.Hush=Hush',ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'play.js'),'utf8'),ctx,{filename:'play.js'});
const lines=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/lines.json')));let ready={};try{ready=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/ready/seconds.json')));}catch{}
const none={gain:{setTargetAtTime(){}}},mixer=()=>({clips:Object.fromEntries(Object.entries(ready).map(([k,v])=>['v:'+k,{duration:v}])),ctx:{currentTime:0},fader:none,srcs:new Set(),play:()=>({stop(){},dur:1}),enter(){},click(){},frame(){}});
const list=(process.argv[2]||'0,1,2,3,4,5').split(',').map(Number),walks=+(process.argv[3]||8);
(async()=>{let bad=0;for(const i of list){ctx.W.seed(7919+i);const g=new ctx.Hush.Game({mixer:mixer(),lines,store:{}}),p=new ctx.Player(g,{care:.8,slip:.25,wander:1,ease:1});let done=false,was=false;const spots=[];g.load(i).then(()=>done=true,()=>done=true);
  while(!done&&g.t<900){p.update(1/30);g.frame(1/30);for(let q=0;q<6;q++)await null;const G=g.guide,m=g.w.me;if(!G)continue;const go=G.way.length>0;if(was&&!go&&Math.hypot(G.x-m.x,G.z-m.z)>3)spots.push({t:g.t,e:{x:m.x,z:m.z},q:{x:G.x,z:G.z},room:G.room});was=go;}
  const w=g.w;for(const d of w.doors){d.open=true;d.ajar=1;}w._s=null;const sp=w.space,free=(x,z)=>w.free(x,z,.25);
  for(const s of spots){const out={};for(const how of ['plain','lead']){let n=0,far=0;for(let k=0;k<walks;k++){let rs=k*7+1;const rr=()=>(rs=rs*16807%2147483647)/2147483647;const at0=w.route(s.e,s.q);const p={...s.e};let off=0,ok=false,j=0,slide=0;
     for(;j<700;j++){if(Math.hypot(p.x-s.q.x,p.z-s.q.z)<1.8){ok=true;break;}const t=sp.from({x:p.x,z:p.z});let a=sp.arrive(t,s.q);if(how==='lead'){s.mem||(s.mem={});a=sp.lead(t,s.q,a);}const A=v=>v?10**(-v.loss[1]/10)/Math.max(.5,v.gain??v.len)**2:0,b=A(a.wall)>A(a.air)?a.wall:a.air;if(!b)break;if(j%4===0)off=(rr()-.5)*.7;const h=Math.atan2(b.x-p.x,b.z-p.z)+off,d=.18,go=(x,z)=>free(x,z)&&(p.x=x,p.z=z,true);
      if(!go(p.x+Math.sin(h)*d,p.z+Math.cos(h)*d)&&!go(p.x+Math.sin(h)*d,p.z)&&!go(p.x,p.z+Math.cos(h)*d))slide++;}
     if(ok){n++;far+=j*.18;}else out.stuck=[p.x.toFixed(1),p.z.toFixed(1)];}out[how]=n;out[how+'far']=n?Math.round(far/n):0;}
   if(out.plain<walks*.75){bad++;}console.log(i,s.t.toFixed(0)+'s',`(${s.e.x.toFixed(1)},${s.e.z.toFixed(1)}) to (${s.q.x.toFixed(1)},${s.q.z.toFixed(1)}) ${s.room||''}`,'plain',out.plain+'/'+walks,out.plainfar+' m','lead',out.lead+'/'+walks,out.leadfar+' m',out.plain<walks&&out.stuck?'stuck '+out.stuck:'');}}
console.log(bad?bad+' spots he can not be found at':'ok');process.exit(bad?1:0);})();
