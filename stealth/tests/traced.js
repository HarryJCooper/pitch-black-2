/* Guards hear by how loud the traced rooms are, so the tests that run without a browser read that loudness too, as PBWorld.echoes does */
const fs=require('fs'),path=require('path'),vm=require('vm');
module.exports=ctx=>{const at=path.join(__dirname,'../../pb3d/echoes-listener.json'),T=vm.runInContext('PBSpace.TOLD',ctx);
  for(const [name,o] of Object.entries(JSON.parse(fs.readFileSync(at)).rooms)){const p=o.parts.slice(o.away?2:0,4);if(p.every(q=>q[3]))T.set(name,25*p.reduce((s,q)=>s+q[3]**2,0)/p.length)}
  if(T.size<20)throw Error('traced rooms: only '+T.size);return T.size};
