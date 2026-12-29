/* Plays Hush with no sound, very fast, and writes down every sound with who made it and where you were: for guards.py.
   node soundcheck/cues-hush.cjs GAMEROOT OUT.jsonl [seeds] */
const fs=require('fs'),path=require('path'),vm=require('vm');const [,,ROOT,OUT,seeds=3]=process.argv,S=path.join(ROOT,'stealth/site'),T=path.join(ROOT,'stealth/tests');
const ctx=vm.createContext({console,setTimeout,Math,Promise});
vm.runInContext(fs.readFileSync(path.join(ROOT,'pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);
for(const f of ['world.js','game.js','levels.js'])vm.runInContext(fs.readFileSync(path.join(S,f),'utf8').replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
vm.runInContext('globalThis.W=W;globalThis.Hush=Hush',ctx);vm.runInContext(fs.readFileSync(path.join(T,'play.js'),'utf8'),ctx,{filename:'play.js'});
const lines=JSON.parse(fs.readFileSync(path.join(ROOT,'stealth/voice/lines.json'))),ready=JSON.parse(fs.readFileSync(path.join(ROOT,'stealth/voice/ready/seconds.json')));
const none={gain:{setTargetAtTime(){}}},rows=[],r1=v=>+v.toFixed(2);
(async()=>{for(let i=0;i<ctx.Hush.levels.length;i++)for(let s=1;s<=seeds;s++){
  ctx.W.seed(s*7919+i);let g;const at=o=>{const f=o.follow;if(f&&f.id)return f.id;let b=null,d=.6;for(const q of g.w?.guards||[]){const e=Math.hypot(q.x-(f||o).x,q.z-(f||o).z);if(!q.off&&e<d){d=e;b=q.id;}}return b;};
  const mixer={clips:Object.fromEntries(Object.entries(ready).map(([k,v])=>['v:'+k,{duration:v}])),ctx:{currentTime:0},fader:none,srcs:new Set(),click(o={}){const m=g.w.me,p=o.follow||o;rows.push({k:'play',lv:i,seed:s,t:r1(g.t),n:'click',own:p.x===undefined,flat:false,x:r1(p.x??m.x),z:r1(p.z??m.z),g:o.g,ref:o.ref,skill:o.skill,facing:o.facing,h:m.h??m.a,me:[r1(m.x),r1(m.z)],who:null,by:p.x===undefined?'me':'listener',dur:.02});return{answers:[]}},enter(){},frame(){},
    play(n,o={}){const w=g.w,p=o.follow||o;const e={k:'play',lv:i,seed:s,t:r1(g.t),n,own:!!o.fix,flat:!!o.flat,x:r1(p.x||0),z:r1(p.z||0),g:o.g,rate:o.rate,who:o.fix||o.flat?null:at(o),dur:mixer.clips[n]?.duration,loop:!!o.loop};rows.push(e);return {stop(){e.end=r1(g.t);},dur:1,set level(v){},get level(){return 1;}};}};
  g=new ctx.Hush.Game({mixer,lines,store:{stones:i>1?2:0,boots:i>2?.6:1}});const p=new ctx.Player(g,{care:.8,slip:.25,wander:1,ease:1});
  let done=false,err=null,next=0;g.load(i).then(()=>done=true,e=>err=e);const dt=1/30;
  while(!done&&!err&&g.t<900){p.update(dt);g.frame(dt);for(let q=0;q<6;q++)await null;
    if(g.t>=next&&g.w){next=g.t+.25;const m=g.w.me;rows.push({k:'at',lv:i,title:ctx.Hush.levels[i].title,seed:s,t:r1(g.t),me:[r1(m.x),r1(m.z)],room:m.room,guards:g.w.guards.filter(q=>!q.off).map(q=>[q.id,r1(Math.hypot(q.x-m.x,q.z-m.z)),q.room,q.state,q.tune?r1(q.sing||0):0,q.who])});}}
  if(err)console.log(i,'error',err.message);else if(!done)console.log(i,s,'did not finish');
}fs.writeFileSync(OUT,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');console.log(rows.length,'rows');})();
