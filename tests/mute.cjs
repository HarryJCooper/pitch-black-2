// A room told to be silent (wet: 0) is silent, at every setting, with rooms beside it, indoors and out, and never makes a value that isn't a number. No browser.
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx=vm.createContext({console,setTimeout,Math,Promise,performance});ctx.globalThis=ctx;
vm.runInContext(fs.readFileSync(path.join(__dirname,'../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);
const S=vm.runInContext('PBSpace',ctx);let bad=0,n=0;S.TOLD.set('hall',.5);
const real=v=>typeof v==='number'?Number.isFinite(v):Array.isArray(v)||ArrayBuffer.isView(v)?Array.from(v).every(real):true;
for(const push of [0,1])for(const kind of ['plain','told','secs','lasts','open'])for(const both of [0,1])for(const shut of [0,1]){
  const more={plain:{},told:{echo:'hall'},secs:{secs:2},lasts:{lasts:Array(9).fill(1.5)},open:{open:'courtyard',wall:'brick'}}[kind],a={x:[0,6],z:[0,5],high:3,wet:0,...more};
  const s=new S.Space({rooms:{a,b:{x:[6.2,16],z:[0,8],high:4,...(both?{wet:0}:{})}},doors:[{id:'d',a:'a',b:'b',x:6.1,z:2.5,w:1.2,kind:shut?'door':'gap',open:0}]},push),what=[push,kind,both?'both':'one',shut?'shut':'open'].join(' ');n++;
  for(const r of s.rooms)for(const [k,v] of Object.entries(r))if(!real(v)&&k!=='lasts'){console.log('WRONG',what,r.id,k,v);bad++}
  if(!(s.rooms[0].E[1]<1e-5)){console.log('WRONG',what,'is heard',s.rooms[0].E[1]);bad++}
  if(!both){const p=new S.Space({rooms:{a:{...a,wet:1},b:{x:[6.2,16],z:[0,8],high:4}},doors:[{id:'d',a:'a',b:'b',x:6.1,z:2.5,w:1.2,kind:shut?'door':'gap',open:0}]},push);if(Math.abs(p.rooms[1].tone[4]/s.rooms[1].tone[4]-1)>.02){console.log('WRONG',what,'the room beside it rings',s.rooms[1].tone[4],'and not',p.rooms[1].tone[4]);bad++}}
}
console.log(n,'silent rooms,',bad,'faults');process.exit(bad?1:0);
