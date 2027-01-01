/* Somebody on the floor above, standing still or walking: which of your steps does he hear? node overhead.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),S=path.join(__dirname,'../site');
const ctx=vm.createContext({console,setTimeout,Math,Promise});vm.runInContext(fs.readFileSync(path.join(S,'../../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);require('./traced')(ctx);
for(const f of ['world.js','game.js','levels.js'])vm.runInContext(fs.readFileSync(path.join(S,f),'utf8').replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
const {W,Hush}=ctx,g=new Hush.Game({mixer:{},lines:{},store:{}}).make(1),w=g.w,P=new W.Guard(w,{...w.L.guards[0],off:false});w.guards=[P];w.L.over.creak=.8;P.x=5;P.z=-43;P.room='beds';P.state='patrol';
const u=w.below(P),heard=(dx,pause,hurry)=>{P.pause=pause;w.L.tick({G:{pike:P}});w.put(u.x+dx,u.z,0);let n=0;for(let i=0;i<8;i++){P.facing=i*Math.PI/4;n+=w.reach(w.me,P,w.stepLoud(w.me.x,w.me.z,hurry))/8;}return n;};
const show=(what,v)=>console.log(what.padEnd(52),v.toFixed(2),v>1?'heard':'not heard');
const a=heard(1,2),b=heard(1,0),c=heard(1,0,true),d=heard(9,2),e=heard(9,2,true);show('an ordinary step under him, while he stands still',a);show('the same step while he walks',b);show('hurrying under him while he walks',c);show('an ordinary step 9 m off, while he stands still',d);show('hurrying 9 m off, while he stands still',e);
assert(a>1.5&&b<.8&&c<1&&d>1);console.log('overhead ok');
