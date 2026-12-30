/* Plays the whole game in one go, in one Game, as a person does: node stealth/tests/whole.js SEEDS [places]
   Says how near a warden was to either of you while the music played, and fails if the game sticks or leads you into somebody. */
const fs=require('fs'),path=require('path'),vm=require('vm'),S=path.join(__dirname,'../site');
const ctx=vm.createContext({console,setTimeout,Math,Promise});
vm.runInContext(fs.readFileSync(path.join(S,'../../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);require('./traced')(ctx);
for(const f of ['world.js','game.js','levels.js'])vm.runInContext(fs.readFileSync(path.join(S,f),'utf8').replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
vm.runInContext('globalThis.W=W;globalThis.Hush=Hush',ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'play.js'),'utf8'),ctx,{filename:'play.js'});
const lines=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/lines.json')));let ready={};try{ready=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/ready/seconds.json')));}catch{}
const none={gain:{setTargetAtTime(){}}};
const mixer=()=>({clips:Object.fromEntries(Object.entries(ready).map(([k,v])=>['v:'+k,{duration:v}])),ctx:{currentTime:0},fader:none,srcs:new Set(),play:()=>({stop(){},dur:1}),enter(){},click(){},frame(){}});
const [,,seeds=2,which]=process.argv;
(async()=>{let bad=0;const list=which?which.split(',').map(Number):[...Array(ctx.Hush.levels.length).keys()];
  for(let s=1;s<=seeds;s++){
    ctx.W.seed(s*7919);const g=new ctx.Hush.Game({mixer:mixer(),lines,store:{}}),p=new ctx.Player(g,JSON.parse(process.env.BOT||'{}'));let total=0;
    for(const i of list){
      g.falls=0;p.falls=0;g.log.length=0;let done=false,err=null;if(i&&process.env.PREP)g.made=g.make(i);g.load(i).then(()=>done=true,e=>err=e);const dt=1/30,G=g.guide,near={on:99,off:0},T={on:0,off:0,closeOn:0,flips:0};let was,led=null;
      while(!done&&!err&&g.t<900){p.update(dt);g.frame(dt);for(let q=0;q<6;q++)await null;
        if(G&&g.i<6){const m=g.w.me,d=Math.min(99,...g.w.guards.filter(q=>!q.off&&!q.deaf&&q.room!==undefined).map(q=>Math.min(Math.hypot(q.x-G.x,q.z-G.z),Math.hypot(q.x-m.x,q.z-m.z))));const on=!!G.on&&!G.dead&&!G.mute;T[on?'on':'off']+=dt;if(on&&d<8)T.closeOn+=dt;if(on)near.on=Math.min(near.on,d);if(was!==undefined&&was!==on)T.flips++;was=on;
          if(i===5&&led===null&&G.z<-24&&!g.w.guards[0].off){led=g.w.guards[0].z>G.z;if(!led){bad++;}}}}
      total+=g.t;if(!done){bad++;}const R=v=>v.toFixed(1);
      console.log(s,i,ctx.Hush.levels[i].title.padEnd(20),done?'ok  ':err?'ERR '+err.stack:'STUCK',Math.round(g.t)+'s caught',g.falls,'| music on',Math.round(T.on)+'s off',Math.round(T.off)+'s, changes',T.flips,'nearest warden while on',R(near.on),'m, under 8 m for',Math.round(T.closeOn)+'s',i===5?(led?'warden behind when led on':'LED TOWARDS HIM'):'',g.log.filter(x=>x.e==='strayed').length+' strayed');
      if(process.env.RADIO)console.log(g.log.filter(x=>x.e==='radio').map(x=>(x.on?'+':'-')+Math.round(x.t)).join(' '));
      if(!done)break;}
    console.log('total',(total/60).toFixed(1),'min');}
  process.exit(bad?1:0);})();
