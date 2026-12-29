/* Stands stock still for four minutes at every checkpoint of every place. Finn should help, and not nag.
   node stealth/tests/still.js [seconds] [places, from 0] */
const fs=require('fs'),path=require('path'),vm=require('vm'),S=path.join(__dirname,'../site');
const ctx=vm.createContext({console,setTimeout,Math,Promise});
vm.runInContext(fs.readFileSync(path.join(S,'../../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);
for(const f of ['world.js','game.js','levels.js'])vm.runInContext(fs.readFileSync(path.join(S,f),'utf8').replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
const V=path.join(__dirname,'../voice/'),lines=JSON.parse(fs.readFileSync(V+'lines.json')),ready=JSON.parse(fs.readFileSync(V+'ready/seconds.json')),none={gain:{setTargetAtTime(){}}};
const mixer=()=>({clips:Object.fromEntries(Object.entries(ready).map(([k,v])=>['v:'+k,{duration:v}])),ctx:{currentTime:0},fader:none,srcs:new Set(),play:()=>({stop(){},dur:1}),enter(){},click(){},frame(){}});
(async()=>{const secs=+process.argv[2]||240;let bad=0;
  for(const i of (process.argv[3]||'0,1,2,3,4,5,6,7,8,9,10,11').split(',').map(Number))for(let c=0;;c++){
    ctx.W.seed(77+i);const g=new ctx.Hush.Game({mixer:mixer(),lines,store:{stones:i>1?2:0,boots:i>2?.6:1}});let done=false;g.load(i).then(()=>done=true,()=>{});if(c>=g.checks.length)break;
    if(c){const k=g.checks[c];g.w.put(k[0],k[1],k[2]||0);g.check=c;if(!i)g.items[0].gone=true;}
    while(!done&&g.t<secs){g.frame(1/30);for(let q=0;q<6;q++)await null;}
    const H=g.log.filter(x=>x.e==='lull'),said=H.map(h=>g.log.find(x=>x.e==='say'&&x.k===h.k&&x.t>=h.t-.1)).filter(Boolean),any=g.log.filter(x=>x.e==='say'&&/^[fh]/.test(x.k)),gaps=[0,...any.map(x=>x.t),secs].map((t,j,a)=>j?t-a[j-1]:0),long=Math.max(...gaps),ok=long<=125;bad+=!ok;
    console.log(ok?'ok ':'BAD',i+1,ctx.Hush.levels[i].title.padEnd(20),'check',c,'longest without Finn',Math.round(long)+'s','caught',g.falls,'|',said.map(x=>Math.round(x.t)+' '+x.k).join(', '));
  }
  console.log(bad?bad+' places leave you standing':'nobody is left standing');process.exit(bad?1:0);})();
