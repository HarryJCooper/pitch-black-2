/* Down a corridor sound glances along the walls and goes on; a side room gets what falls on its door.   node tests/glance.cjs */
const vm=require('vm'),fs=require('fs'),path=require('path'),assert=require('assert'),c={document:{},location:{href:'file:///'},URL,WeakMap,console,Math,performance};c.globalThis=c;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../pb3d/world.js'),'utf8'),c);
/* a room, a corridor and a room past it, all in a line, and a room to the side of the corridor */
const make=(wall,w=2)=>({rooms:{a:{x:[-4,4],z:[0,6],high:3,wall:'plaster',floor:'wood'},hall:{x:[-1,1],z:[-12.2,-.2],high:3,wall,floor:wall==='cloth'?'carpet':'stone'},b:{x:[-4,4],z:[-18.4,-12.4],high:3,wall:'plaster',floor:'wood'},side:{x:[1.2,6],z:[-9,-4],high:3,wall:'plaster',floor:'wood'}},doors:[{id:'n',a:'a',b:'hall',x:0,z:-.1,w,high:3},{id:'f',a:'hall',b:'b',x:0,z:-12.3,w,high:3},{id:'s',a:'hall',b:'side',x:1.1,z:-6.5,w:1,high:2.1}]});
const S=(m)=>new c.PBSpace.Space(m,0,0),into=(m,to,from)=>{const s=S(m),t=s.from({x:to[0],z:to[1],y:1.6});return 20*Math.log10(s.arrive(t,{x:from[0],z:from[1],y:1.5}).rung.get(t.room))};
const O={};for(const [n,m] of Object.entries({hard:make('stone'),soft:make('cloth'),narrow:make('stone',.8)})){O[n]={far:into(m,[2,-15],[2,3]),side:into(m,[4,-6],[2,3]),hall:into(m,[0,-6],[2,3]),back:into(m,[2,3],[2,-15])};console.log(n.padEnd(7),Object.entries(O[n]).map(([k,v])=>k+' '+v.toFixed(1)).join('  '))}
assert(O.hard.far-O.soft.far>4,'a hard corridor carries more than a soft one');assert(O.hard.far>O.hard.side,'the room at the end gets more than the one to the side');assert(Math.abs(O.hard.far-O.hard.back)<1.5,'the same both ways');
/* nothing is made out of nothing: what leaves an opening is never more than went in */
for(const w of [.8,2]){const s=S(make('stone',w));s.arrive(s.from({x:0,z:-6,y:1.6}),{x:2,z:3,y:1.5});const f=s.flows;for(const e of f.W)assert(f.on[e.i]<=.9501&&f.share[e.i]<=f.on[e.i]+1e-9,e.d.id+' '+f.on[e.i])}
/* and no jump as you walk down it */
{const m=make('stone'),s=S(m);let was=null,most=0;for(let z=-.8;z>-11.8;z-=.05){const t=s.from({x:.3,z,y:1.6}),v=20*Math.log10(s.arrive(t,{x:2,z:3,y:1.5}).rung.get(t.room));if(was!=null)most=Math.max(most,Math.abs(v-was));was=v}console.log('biggest step in 5 cm',most.toFixed(2),'dB');assert(most<.5)}
console.log('ok');
