// A traced room is as loud as its tracing says, to the guards as well as to the ears. No browser.
const fs=require('fs'),path=require('path'),vm=require('vm');
const ctx=vm.createContext({console,setTimeout,Math,Promise,performance});ctx.globalThis=ctx;
vm.runInContext(fs.readFileSync(path.join(__dirname,'../pb3d/world.js'),'utf8').split('const PBWorld=')[0],ctx);
const S=vm.runInContext('PBSpace',ctx),of=(push,echo)=>new S.Space({rooms:{a:{x:[0,8],z:[0,6],h:3,walls:'plaster',floor:'wood',ceiling:'plaster',echo}}},push).rooms[0].E[1];
let bad=0;const say=(what,ok,v)=>{console.log((ok?'ok   ':'WRONG'),what,v);if(!ok)bad++};
const plain=of(0,undefined);
S.TOLD.set('same',plain);S.TOLD.set('soft',plain/10);S.TOLD.set('odd',plain*1e4);
/* since 2.40 what is told counts double at push 0: full simulations of eight rooms are 3 dB louder than the level that keeps a pushed game as it was */say('told the same, twice as loud at push 0',Math.abs(of(0,'same')/plain/2-1)<.03,of(0,'same')/plain);
say('told a tenth, a tenth',Math.abs(of(0,'soft')/of(0,'same')-.1)<1e-9,of(0,'soft')/of(0,'same'));
say('a mistake in a file cannot shout',of(0,'odd')/plain<=4.0001,of(0,'odd')/plain);
say('a name nobody has traced changes nothing',of(0,'nobody')===plain,1);
{const church=(push,echo)=>new S.Space({rooms:{a:{x:[0,24],z:[0,60],h:26,high:26,wall:'stone',floor:'stone',roof:'stone',secs:3,echo}}},push).rooms[0].E[1];
S.TOLD.set('church',church(0)/20);const q=p=>10*Math.log10(church(p,'church')/church(p));say('as in life a faint church is as faint as it is told',q(0)<-8.5,q(0));say('pushed, no more than 2 dB down',q(1)>-2.1&&q(1)<-1,q(1))}
process.exit(bad?1:0);
