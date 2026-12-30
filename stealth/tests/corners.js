/* The corners people get into: caught by somebody in the middle of something, never clicking, never throwing, clicking without stopping, resting a finger. node stealth/tests/corners.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),S=path.join(__dirname,'../site');
const ctx=vm.createContext({console,setTimeout,Math,Promise});
vm.runInContext(fs.readFileSync(path.join(S,'../../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);require('./traced')(ctx);
for(const f of ['world.js','game.js','levels.js'])vm.runInContext(fs.readFileSync(path.join(S,f),'utf8').replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
vm.runInContext('globalThis.W=W;globalThis.Hush=Hush',ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'play.js'),'utf8'),ctx,{filename:'play.js'});
const lines=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/lines.json')));let ready={};try{ready=JSON.parse(fs.readFileSync(path.join(__dirname,'../voice/ready/seconds.json')));}catch{}
const none={gain:{setTargetAtTime(){}}};
const mixer=()=>({clips:Object.fromEntries(Object.entries(ready).map(([k,v])=>['v:'+k,{duration:v}])),ctx:{currentTime:0},fader:none,srcs:new Set(),play:()=>({stop(){},dur:1}),enter(){},click(){},frame(){}});

const play=async(i,secs,{until=()=>false,each=()=>{},bot={care:.8,slip:.25,wander:1,ease:1}}={})=>{ctx.W.seed(21+i);const g=new ctx.Hush.Game({mixer:mixer(),lines,store:{}}),p=bot&&new ctx.Player(g,bot);let done=false,err=null;g.load(i).then(()=>done=true,e=>err=e);
  while(!done&&!err&&g.t<secs&&!until(g)){p?.update(1/30);each(g);g.frame(1/30);for(let q=0;q<6;q++)await null;}if(err)throw err;return{g,p,done};};
const says=(g,k)=>g.log.filter(x=>x.e==='say'&&x.k===k).length,noC=g=>{g.taps=g.taps.filter(x=>x!=='C');},noT=g=>{g.taps=g.taps.filter(x=>x!=='T'&&x!=='Q'&&x!=='E');};
let bad=0;const ok=(w,c,x='')=>{console.log(c?'ok  ':'FAIL',w,x);if(!c)bad++;};
const tests={
  async kept(){for(const i of [0,1,5]){let hit=null,r=await play(i,900,{each(g){const P=g.G.pike;if(hit===null&&P.keep&&!P.off&&!g.busy&&g.w.me.room&&g.t>1&&(i||g.t>520)){hit=g.t;P.state='caught';g.caught(P);}else if(hit&&g.t>hit+8&&g.t<hit+8.05)hit=P.state==='caught'?-1:hit;}});ok('caught by somebody kept, place '+(i+1),hit>0&&r.done&&r.g.falls>=1,`at ${hit?.toFixed?.(0)}, falls ${r.g.falls}, done ${r.done} ${r.g.t.toFixed(0)}s`);}},
  async shore(){let from=null;const r=await play(5,500,{each(g){noC(g);if(g.L.sea&&g.L.ask)from??=g.t;},until:g=>from&&g.t>from+75});ok('the shore waits for a click',!r.done&&says(r.g,'w_there')>=2,'asked '+says(r.g,'w_there'));},
  async bed(){const r=await play(6,90,{each:noC});ok('the last place asks again',!r.done&&says(r.g,'z_1')+says(r.g,'c_you')>=4,says(r.g,'z_1')+says(r.g,'c_you')+' times');},
  async yard(){let from=null;const r=await play(2,400,{each(g){noT(g);if(g.L.throwing)from??=g.t;},until:g=>from&&g.t>from+100});ok('the yard waits for a stone',!r.done&&says(r.g,'y_stone')>=3&&!says(r.g,'y_nice'),'asked '+says(r.g,'y_stone'));},
  async anxious(){let n=0;const r=await play(5,60,{bot:null,each(g){if(Math.round(g.t*30)%15===0)g.taps.push('C');}});const a=r.g.log.filter(x=>x.e==='tongue'&&x.t>5).length;ok('somebody who never stops clicking is answered',a>=6,a+' answers in 55 s');},
  async finger(){let r=await play(5,60,{bot:null,each(g){g.keys.Z=g.keys.soft=true;}});ok('a resting finger never gasps',!r.g.log.some(x=>x.e==='gasp')&&r.g.log.some(x=>x.e==='breathe'));r=await play(5,30,{bot:null,each(g){g.keys.Z=true;}});ok('holding Space still does',r.g.log.some(x=>x.e==='gasp'));},
  async tunnel(){for(const [w,at] of [['told at once',-50],['told late',-34],['never told',null]]){let c=false,off=null;const r=await play(5,170,{each(g){const P=g.G.pike;if(!g.L.yours){if(g.t<60||g.L.ask)noC(g);}else{noC(g);if(!c&&at!==null&&P.z>at&&g.L.ask){c=true;g.taps.push('C');}}if(g.L.hold&&off===null)off=P.z;},until:g=>says(g,'x_did')});ok('the tunnel, '+w,r.g.falls===0&&says(r.g,'x_did')===1&&says(r.g,'x_who')===(at===null?1:0),`music off with him at ${off?.toFixed(0)}, falls ${r.g.falls}, x_who ${says(r.g,'x_who')}, ${r.g.t.toFixed(0)}s`);}},
  async lost(){let r=await play(0,420,{until:g=>g.t>150&&g.guide.away&&!g.L.pinned,});const g=r.g,t0=g.t;let h=0;while(g.t<t0+130){g.keys={F:true};if(Math.round(g.t*30)%60===0)g.taps.push('turnR');g.frame(1/30);for(let q=0;q<6;q++)await null;}ok('walking about lost brings a word',g.log.some(x=>x.e==='strayed'&&x.t>t0));},
};
(async()=>{for(const k of process.argv[2]?.split(',')||Object.keys(tests))try{await tests[k]();}catch(e){ok(k,false,e.stack);}process.exit(bad?1:0);})();
