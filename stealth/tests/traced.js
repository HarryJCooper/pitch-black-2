/* Guards hear by how loud the traced rooms are, so the tests that run without a browser read that too, with the engine's own sum for it */
const fs=require('fs'),path=require('path'),vm=require('vm'),P=path.join(__dirname,'../../pb3d/');
module.exports=ctx=>{const tell=fs.readFileSync(P+'world.js','utf8').match(/const (tell=\(name,o\)=>\{.*\});?$/m);if(!tell)throw Error('traced rooms: the engine tells their loudness in a new way');
  if(!fs.existsSync(P+'echoes-listener.json'))throw Error('no traced rooms in pb3d/: these tests are about the rooms as traced');
  const rooms=JSON.parse(fs.readFileSync(P+'echoes-listener.json')).rooms;ctx.__rooms=rooms;
  const n=vm.runInContext('{const '+tell[1]+';for(const n in __rooms)tell(n,__rooms[n]);PBSpace.TOLD.size}',ctx);if(n<20)throw Error('traced rooms: only '+n);return n};
