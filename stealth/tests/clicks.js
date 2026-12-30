// What a player's own click tells: the same click in different spots, compared by ear bands. node clicks.js [easy]
// "Told apart" means some band of the click (with all that comes within 50 ms) differs by 2 dB or more at either ear.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'../..'),site=root+'/stealth/site',EASY=process.argv[2]||'0';
const T={'.html':'text/html','.js':'text/javascript','.wasm':'application/wasm'};
// place, name, x, z, facing (0 is -z, clockwise)
const H=Math.PI/2,SPOTS=[[0,'wash, middle, facing along it',0,-51.4,H],[0,'wash, wall at 2 m',-1,-51.4,-H],[0,'wash, wall at 1 m',-2,-51.4,-H],[0,'wash, wall at .5 m',-2.5,-51.4,-H],
 [0,'wash, facing the wall beside the gap, 1 m',3,-53,Math.PI*0],[0,'wash, facing the gap, 1 m',0,-53,0],[0,'neck, along it',0,-59,0],[0,'neck, wall at 1.4 m',0,-59,H],[0,'vault, open',0,-73,0]];
const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0],f=p.startsWith('/pb3d/')?root+p:site+p;if(p==='/b'){r.writeHead(200,{'content-type':'text/html'});return r.end(['pb3d/pb3d.js','pb3d/world.js','pb3d/rain.js','world.js','sound.js','data.js','game.js','levels.js'].map(x=>`<script src="/${x}"></script>`).join(''));}
 fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b);});});
srv.listen(0,async()=>{const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(`http://localhost:${srv.address().port}/b`);
const out=await p.evaluate(async([SPOTS,easy])=>{await PBWorld.echoes('pb3d/echoes-listener');const res=[],F=[350,700,1400,2800,5600,11000];
 for(const [i,name,x,z,h] of SPOTS){const g=new Hush.Game({mixer:{},lines:{},store:{}}),w=g.make(i).w,S=w.scene(),sr=48000,ctx=new OfflineAudioContext(2,sr*2,sr),G=ctx.createGain();G.connect(ctx.destination);
  const pb=await PBWorld.create(ctx,{out:G,flat:G,push:0,barriers:0});S.listener={x,z,h};await pb.prepare?.(S);pb.load(S);for(let t=.05;t<1.95;t+=.05)ctx.suspend(t).then(()=>{pb.update?.(.05);pb.frame?.(.05);if(Math.abs(t-.5)<.02)pb.click({skill:.3,g:1,easy});ctx.resume();});
  const o=await ctx.startRendering(),band=async f=>{const c=new OfflineAudioContext(2,o.length,sr),q=c.createBufferSource();q.buffer=o;const v=c.createBiquadFilter(),v2=c.createBiquadFilter();for(const y of[v,v2]){y.type='bandpass';y.frequency.value=f;y.Q.value=1.2;}q.connect(v);v.connect(v2);v2.connect(c.destination);q.start();return c.startRendering();};
  let a0=0;const L=o.getChannelData(0);let m=0;for(const v of L)m=Math.max(m,Math.abs(v));while(Math.abs(L[a0])<m*.1)a0++;const e=(y,a,b)=>[0,1].map(c=>{let s=1e-12;const d=y.getChannelData(c);for(let k=a0+Math.round(a*sr);k<a0+b*sr;k++)s+=d[k]**2;return 10*Math.log10(s);});
  const near=[],tail=[];for(const f of F){const y=await band(f);near.push(e(y,-.004,.05));tail.push(e(y,.05,1.2));}res.push({name,near,tail});}
 return res;},[SPOTS,+EASY]);
const base=out[0],f=n=>(n>=0?'+':'')+n.toFixed(1);
console.log('easy '+EASY+': against "'+base.name+'", louder ear, 350 700 1400 2800 5600 11k; then the ring after 50 ms at 700 and 2800');
const df=(a,b,k)=>a.near.map((v,j)=>v.map((q,c)=>q-b.near[j][c])).map(v=>Math.abs(v[0])>Math.abs(v[1])?v[0]:v[1]);
for(const r of out){const d=df(r,base);console.log(r.name.padEnd(44),d.map(f).join(' '),'|',f(Math.max(...r.tail[1])-Math.max(...r.near[1])),f(Math.max(...r.tail[3])-Math.max(...r.near[3])));}
const [wall,gap]=[out[4],out[5]];console.log('gap against the wall beside it:',df(gap,wall).map(f).join(' '));await b.close();srv.close();process.exit();});
