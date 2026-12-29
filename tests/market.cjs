/* Can you hear what is in front of you in the market?
     node tests/market.cjs            starts its own server. Part of every build (overnight/build-install.sh).
   From every half metre of the streets, before and after the last passage opens, everything in plain sight should arrive
   no more than 3 dB quieter than distance and air alone would make it. Close to corners some places are quieter than that:
   29 December 2026, 10 in 100, the worst 10.7 dB. It fails over 12 in 100, over 12 dB anywhere, or if anything can't be heard at all. */
const path=require('path'),fs=require('fs'),{spawn}=require('child_process');process.chdir(path.join(__dirname,'..'));
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');(async()=>{const g=fs.readFileSync('game.js','utf8'),i=g.indexOf('const streetRects=['),j=g.indexOf('const map=acousticMap(streetRects'),src=g.slice(i,j)+';[streetRects,streetZones]';
const port=23000+Math.floor(Math.random()*7000),server=spawn(process.execPath,['pass8/serve.cjs',port],{stdio:'ignore'});let b,bad=1;
try{await new Promise(r=>setTimeout(r,2000));b=await chromium.launch({channel:'chrome',headless:true});const p=await b.newPage();
await p.goto('http://127.0.0.1:'+port,{timeout:120000});await p.waitForFunction(()=>typeof PB!=='undefined'&&PB.acoustics?.places,{},{timeout:120000});
const r=await p.evaluate(src=>{let [R,Z]=(0,eval)('(()=>{'+src.replace(/;\[streetRects,streetZones\]$/,';return [streetRects,streetZones]')+'})()');const out=[];let failed=0,seen_=0,over=0;
for(const wide of [0,1]){if(wide)R=[...R,[-25,-20,-32,-16],[-25,-14,-35,-29],[-32,-24,-28,-22]];
const w=PB.acoustics.places['ground-map']({rects:R,zones:Z}).world,sp=new PBSpace.Space(w,1);
const inn=(x,z,m)=>R.some(([a,b,c,d])=>x>=a+m&&x<=b-m&&z>=c+m&&z<=d-m);
const clear=(x,z)=>[[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([a,b])=>inn(x+a,z+b,0));
const seen=(a,q)=>[[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([i,j])=>{const d=Math.hypot(a.x-q.x,a.z-q.z),n=Math.ceil(d/.1);for(let k=0;k<=n;k++)if(!inn(a.x+i+(q.x-a.x)*k/n,a.z+j+(q.z-a.z)*k/n,0))return false;return true});
const Q={crowd1:[-4,2],crowd2:[16,-6],fire1:[-10,-12],fire2:[1,-26],fire3:[5,-3],cab:[14,-24],fountain:[-9,-24],archive:[-19,-13],post:[-22,-1],memorial:[-11,-36],stall1:[-4.5,-2.5],stall2:[15,-5],stall3:[-10,-14],stall4:[4,-25],seller:[4.4,-1.8],coins:[23,-7],talk1:[-3,-1],talk2:[14,-5],talk3:[10.94,-1.51],talk4:[6,1]};
let tot=0,bad=0;for(const [n,[x,z]] of Object.entries(Q)){let c=0,f=0,worst=[0];for(let X=-26;X<=27;X+=.5)for(let Y=-40;Y<=5;Y+=.5){if(!clear(X,Y)||!seen({x:X,z:Y},{x,z}))continue;const a=sp.arrive(sp.from({x:X,z:Y}),{x,z,y:1.6}).air,l=a?Math.max(a.loss[0],a.loss[1]):99,len=Math.hypot(X-x,Y-z);c++;const ex=l-.026*len;if(ex>3){f++;if(ex>worst[0])worst=[+ex.toFixed(1),X,Y]}}tot+=c;bad+=f;seen_+=c;over+=f;if(worst[0]>12)failed++;if(!c)failed++;if(f||!c)out.push((wide?'opened ':'')+n+': '+f+' of '+c+' places over 3 dB too quiet, worst '+worst)}
const s=sp.arrive(sp.from({x:0,z:2}),{x:-4,z:2,y:1.6}).air;out.push((wide?'opened ':'')+'total '+bad+' of '+tot+'; crowd1 from the start '+(s?s.loss.map(v=>v.toFixed(1)):'none'))}
if(over/seen_>.12)failed++;out.push(over+' of '+seen_+' over 3 dB too quiet');return {out,failed}},src);
console.log(r.out.join('\n'));bad=r.failed;console.log(bad?'FAILED':'PASSED')}finally{await b?.close();server.kill()}process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
