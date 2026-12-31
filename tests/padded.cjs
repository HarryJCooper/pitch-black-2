// Nobody has to wait long for a gap in the padded hall: somebody who only listens, stands aside and walks gets through unheard.
'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'padded-')),init=path.join(dir,'init.js');
fs.writeFileSync(init,fs.readFileSync(path.join(__dirname,'padded-walk.js'),'utf8')+`
(()=>{let from=null,last=null;const k=setInterval(()=>{if(typeof PB==='undefined'||!PB.state)return;const w=PB.state.world,q=w?.quiet;if(q&&w.area==='Padded hall'){if(PB.state.mode==='walk')from??=PB.now();last={throws:q.throws,heard:q.heard,falls:q.falls,took:from===null?0:PB.now()-from};}else if(last?.took){console.warn('PADDED '+JSON.stringify(last));clearInterval(k);}},50);})();`);
const out=path.join(dir,'r.json'),p=spawn('node',[path.join(__dirname,'night-playthrough.cjs')],{cwd:path.join(__dirname,'..'),env:{...process.env,START:'19',STOP_SCENE:'7',MAX_MS:'300000',INIT:init,OUT:out},stdio:'ignore'});
p.on('exit',()=>{const r=JSON.parse(fs.readFileSync(out,'utf8')).warns.find(w=>w.startsWith('PADDED '));fs.rmSync(dir,{recursive:true,force:true});assert.ok(r,'never got through');const v=JSON.parse(r.slice(7));console.log(r);assert.equal(v.throws+v.heard+v.falls,0);assert.ok(v.took<45,'it took '+v.took);console.log('padded ok');});
