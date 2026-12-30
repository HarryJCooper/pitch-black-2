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
const [,,which='all',seeds=3,verbose]=process.argv;
if(process.env.KEEN)ctx.W.keen=+process.env.KEEN;
(async()=>{
  let bad=0;const list=which==='all'?[...Array(ctx.Hush.levels.length).keys()]:which.split(',').map(Number),T=[];
  for(const i of list)for(let s=1;s<=seeds;s++){
    ctx.W.seed(s*7919+i);const g=new ctx.Hush.Game({mixer:mixer(),lines,store:{}}),p=new ctx.Player(g,JSON.parse(process.env.BOT||'{}'));
    let done=false,err=null;g.load(i).then(()=>done=true,e=>err=e);const dt=1/30;
    while(!done&&!err&&g.t<(+process.env.MAX||900)){p.update(dt);g.frame(dt);for(let q=0;q<6;q++)await null;if(process.env.TRACE&&Math.round(g.t*30)%60===0){const m=g.w.me;console.log(g.t.toFixed(0),m.x.toFixed(1),m.z.toFixed(1),m.room,p.plan.length,JSON.stringify(p.plan[0]),p.going,g.w.guards.filter(q=>!q.off).map(q=>q.id+':'+q.state+'@'+q.x.toFixed(0)+','+q.z.toFixed(0)).join(' '));}}
    T.push([i,g.t]);if(!done)bad++;
    console.log(i,ctx.Hush.levels[i].title.padEnd(22),'seed',s,done?'ok  ':err?'ERR '+err.stack:'STUCK',Math.round(g.t)+'s','caught',g.falls,'alerts',g.log.filter(x=>x.e==='alert').length,'throws',g.log.filter(x=>x.e==='throw').length,done?'':JSON.stringify([g.w.me.x.toFixed(1),g.w.me.z.toFixed(1),p.plan[0]]));
    if(verbose)for(const x of g.log)console.log('   ',JSON.stringify(x));
  }
  let sum=0;for(const i of list){const a=T.filter(x=>x[0]===i).map(x=>x[1]);sum+=a.reduce((p,q)=>p+q,0)/a.length;}console.log('average total',(sum/60).toFixed(1),'minutes; failed',bad);
})();
