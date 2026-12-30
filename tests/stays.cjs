/* An open doorway lets some of a room's own ring out, for good but for what the next room sends back (2.49). Shut, or measured with its doorways, a room keeps it all */
const assert=require('assert'),S=new Function(require('fs').readFileSync(__dirname+'/../pb3d/world.js','utf8').split('const PBWorld=')[0]+';return PBSpace')();
const m={soak:[.045,.043,.06],stop:[60,60,60]},dB=v=>20*Math.log10(v);
const make=(open,more={},next={})=>new S.Space({rooms:{a:{x:[0,4],z:[0,4],high:2.8,wall:m,floor:m,full:0,...more},b:{x:[4.2,8.2],z:[0,4],high:2.8,wall:m,floor:m,full:0,...next}},doors:[{id:'d',a:'a',b:'b',x:4.1,z:2,w:1.8,high:2.2,kind:'door',open}]},0,0);
/* what a shorter ring has taken off counts as well (2.53: also by a door) */const kept=s=>dB(s.stays(s.rooms[0]))+10*Math.log10(s.rooms[0].E[1]/full);
const full=make(0).rooms[0].E[1],open=kept(make(1)),half=kept(make(.3)),shut=kept(make(0)),out=kept(make(1,{},{open:'courtyard',high:3})),lasts=dB((o=>o.stays(o.rooms[0]))(make(1,{lasts:Array(9).fill(1.5)})));
console.log('dB: open',open.toFixed(2),'ajar',half.toFixed(2),'shut',shut.toFixed(2),'open on a yard',out.toFixed(2),'measured',lasts);
/* sound bounced through two such rooms: -2.0 in all. The textbook: -1.6 */
assert(open<-1.2&&open>-2.4);assert(half<shut&&half>open);assert(shut>-.1);assert(out<open);assert.equal(lasts,0);
/* a guard in the room hears less of it as well */
const e=o=>{const s=make(o),t=s.tree?.({x:3,z:3.2})??null;return t&&s.level(t,{x:.6,z:.6,y:1.5}).e};const a=e(1),b=e(0);if(a!=null)assert(a<b);
console.log('ok');
