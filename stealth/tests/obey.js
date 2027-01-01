/* Plays levels with no sound, hundreds of times faster than life.
   node stealth/tests/sim.js [level|all] [seeds] [verbose] */
const fs=require('fs'),path=require('path'),vm=require('vm'),S=path.join(__dirname,'../site');
const ctx=vm.createContext({console,setTimeout,Math,Promise});
vm.runInContext(fs.readFileSync(path.join(S,'../../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);require('./traced')(ctx);
for(const f of ['world.js','game.js','levels.js'])vm.runInContext(fs.readFileSync(path.join(S,f),'utf8').replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
vm.runInContext('globalThis.W=W;globalThis.Hush=Hush',ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'play.js'),'utf8'),ctx,{filename:'play.js'});
const lines=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/lines.json')));let ready={};try{ready=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/ready/seconds.json')));}catch{}
const none={gain:{setTargetAtTime(){}}};
const mixer=()=>({clips:Object.fromEntries(Object.entries(ready).map(([k,v])=>['v:'+k,{duration:v}])),ctx:{currentTime:0},fader:none,srcs:new Set(),play:()=>({stop(){},dur:1}),enter(){},click(){},frame(){}});

if(process.env.KEEN)ctx.W.keen=+process.env.KEEN;

/* Somebody who does exactly what the old man taught, in the first place: two clicks, come; silence, be still; music, come. node obey.js [seeds] [v] */
const seeds=+process.argv[2]||12,v=process.argv[3];
(async()=>{const all=[];
for(let s=1;s<=seeds;s++){ctx.W.seed(s*7919);const g=new ctx.Hush.Game({mixer:mixer(),lines,store:{}}),p=new ctx.Player(g,{deaf:1,care:3,slip:.25,wander:true,ease:1});
  let done=false,err=null,on=-1,sign=-99,n0=0,taught=0,first=0;const rec={signs:[],alerts:[],wait:0,cur:0,stairs:0,falls:0};g.load(0).then(()=>done=true,e=>err=e);const dt=1/30;
  while(!done&&!err&&g.t<1200){p.update(dt);
    const L=g.log;for(;n0<L.length;n0++){const x=L[n0];if(x.e==='say'&&x.k==='g_on')taught=x.t;if(taught&&x.e==='tongue'&&x.n===2&&!g.guide.on){sign=g.t;rec.signs.push(+(x.t-taught).toFixed(0));}
      if(taught&&x.e==='alert'){const P=g.w.guards[0],m=g.w.me;rec.alerts.push([+(x.t-taught).toFixed(0),'since sign',+(x.t-sign).toFixed(1),'me',m.room,m.x.toFixed(0),m.z.toFixed(0),'pike',P.room,P.x.toFixed(0),P.z.toFixed(0)].join(' '));}if(x.e==='room'&&x.room==='stairs')rec.stairs=x.t-taught;}
    if(taught&&!rec.stairs){const may=g.guide.on||g.t-sign<(+process.env.HOLD||5.5);if(!may){g.keys.F=false;rec.cur+=dt;rec.wait=Math.max(rec.wait,rec.cur);}else rec.cur=0;}
    g.frame(dt);for(let q=0;q<6;q++)await null;}
  all.push(rec);rec.falls=g.falls;console.log('seed',s,done?'ok ':err?err.stack:'STUCK','alerts',rec.alerts.length,'caught',g.falls,'longest wait',rec.wait.toFixed(0),'to the stairs',rec.stairs.toFixed(0),v?'\n   signs '+rec.signs.join(' ')+'\n   '+rec.alerts.join('\n   '):'');}
const w=all.map(r=>r.wait).sort((a,b)=>a-b);console.log('plays with an alert',all.filter(r=>r.alerts.length).length,'of',seeds,'| longest wait: usual',w[w.length>>1].toFixed(0),'most',w.at(-1).toFixed(0),'| to the stairs',(all.reduce((a,r)=>a+r.stairs,0)/seeds).toFixed(0),'s | caught',all.reduce((a,r)=>a+r.falls,0));
})();
