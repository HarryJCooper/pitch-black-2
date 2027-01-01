// The glass at the end waits for an answer. Asking to hear him again and keeping quite still are not one.
//   GAME_URL=http://127.0.0.1:8781 node tests/glass.cjs
'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'glass-')),init=path.join(dir,'init.js'),out=path.join(dir,'r.json');
fs.writeFileSync(init,`(()=>{const o={};let at=0,asked=false;const real=KeyboardEvent;
 const k=setInterval(()=>{if(typeof PB==='undefined'||!PB.state)return;const S=PB.state,here=S.world?.phase==='glass'&&S.mode==='choice';
  if(here&&!at){at=performance.now();window.__glass=true;o.buttons=[...document.querySelectorAll('#pad button')].map(b=>b.dataset.label);o.read=o.buttons.map(t=>!!EF.recorded(t));}
  if(here&&!asked&&performance.now()-at>1500){asked=true;PB.input.repeat();}
  if(at&&performance.now()-at>14000){o.waited=here;window.__glass=false;console.warn('GLASS '+JSON.stringify(o));clearInterval(k);}},30);
 // The player who plays the rest of the chapter keeps his hands off until then.
 addEventListener('keydown',e=>{if(window.__glass){e.stopImmediatePropagation();e.preventDefault();}},true);})();`);
const p=spawn('node',[path.join(__dirname,'night-playthrough.cjs')],{cwd:path.join(__dirname,'..'),env:{...process.env,START:'10',CHOICE:'L',MAX_MS:'540000',INIT:init,OUT:out},stdio:'ignore'});
p.on('exit',()=>{const j=JSON.parse(fs.readFileSync(out,'utf8')),g=j.warns.find(w=>w.startsWith('GLASS '));fs.rmSync(dir,{recursive:true,force:true});console.log(g,'finished',j.r.finished);assert.ok(g,'never came to the glass');const v=JSON.parse(g.slice(6));
 assert.equal(v.buttons.length,2);assert.deepEqual(v.read,[true,true]);assert.equal(v.waited,true);assert.equal(j.r.finished,true);console.log('glass ok');});
