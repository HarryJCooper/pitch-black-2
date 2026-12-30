/* A cupboard to the ceiling that nearly crosses a room makes two rooms of it, joined by the gap: the ring is weaker on the far side, a little stronger on yours, and nothing jumps on the way round the end.   node tests/split.cjs
   Against ray tracing of 96 such rooms, the ring as a whole was 2.0 dB off on average, and is 1.4 */
const vm=require('vm'),fs=require('fs'),path=require('path'),assert=require('assert'),c={document:{},location:{href:'file:///'},URL,WeakMap,console,Math,performance};c.globalThis=c;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../pb3d/world.js'),'utf8'),c);const {Space}=c.PBSpace;
const at=(f,q,e)=>{const s=new Space({rooms:{r:{x:[0,10],z:[0,6],high:3,wall:'plaster',floor:'wood',secs:.6}},props:f?[{x:[4.8,5.2],z:[0,6*f],high:3,mat:'plaster'}]:[]},0);return 10*Math.log10(s.parted(s.rooms[0],q,e))};
const a={x:2,z:2},b={x:8,z:2};console.log('across, how much is closed off:',[0,.1,.3,.5,.7,.9].map(f=>f+': '+at(f,a,b).toFixed(1)).join('  '),' on your side:',[.3,.5,.7,.9].map(f=>f+': '+at(f,a,{x:3,z:4}).toFixed(1)).join('  '));
assert(at(0,a,b)===0);assert(at(.1,a,b)>-1);let was=1;for(const f of [.3,.5,.7,.9]){const v=at(f,a,b);assert(v<was);was=v;assert(at(f,a,{x:3,z:4})>=0)}assert(at(.9,a,b)<-4);
/* the same both ways round, or nearly */assert(Math.abs(at(.7,a,b)-at(.7,b,a))<1);
let last=null,most=0;for(let i=0;i<=200;i++){const v=at(.7,a,{x:3+i*.02,z:5.1});if(last!==null)most=Math.max(most,Math.abs(v-last));last=v}console.log('biggest step in 2 cm on the way past the end:',most.toFixed(2),'dB');assert(most<.25);
console.log('ok');
