/* What colour does a head give a sound, averaged over every direction?   node realism/colour.cjs
   Headphones are made so that an even head gives an even sound. Ours, beside the browser's, in dB, third octaves. No room, no echoes. */
const {chromium}=require('../tests/pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch();
 const run=async head=>{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://127.0.0.1:'+srv.address().port);const o=await p.evaluate(async head=>{const sr=48000,F=[100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000],n=8192,all=F.map(()=>0),front=F.map(()=>0);let W=0;
   const dirs=[];for(let el=-30;el<=60;el+=15)for(let az=0;az<360;az+=15)dirs.push([az*Math.PI/180,el*Math.PI/180]);
   /* one moment each, one after another, in the same recording */
   const SLOT=3072,PRE=1024,c=new OfflineAudioContext(2,(dirs.length+4)*SLOT,sr);if(head==='browser')await new Promise(r=>setTimeout(r,10));else await PB3D.load(c,{profile:+head});
   dirs.forEach(([a,e],k)=>{const u=c.createBuffer(1,SLOT,sr),s=c.createBufferSource();u.getChannelData(0)[PRE]=1;s.buffer=u;let q;if(head==='browser'){q=c.createPanner();q.panningModel='HRTF';q.rolloffFactor=0;q.input=q}else{q=PB3D.create(c);q.echo.value=0}
     q.positionX.setValueAtTime(Math.sin(a)*Math.cos(e)*2,0);q.positionY.setValueAtTime(Math.sin(e)*2,0);q.positionZ.setValueAtTime(-Math.cos(a)*Math.cos(e)*2,0);s.connect(q.input);q.connect(c.destination);s.start((k+2)*SLOT/sr)});
   const x=await c.startRendering();
   dirs.forEach(([a,e],k)=>{const w=Math.cos(e),from=(k+2)*SLOT+PRE-60;W+=w*2;for(const ch of [0,1]){const d=x.getChannelData(ch);F.forEach((f,j)=>{let t=0,m=0;for(let g=f/1.122;g<f*1.122;g+=Math.max(6,f/40)){let re=0,im=0;const z=2*Math.PI*g/sr,C=Math.cos(z),S=Math.sin(z);let cr=1,ci=0;for(let i=from;i<from+1200;i++){re+=d[i]*cr;im-=d[i]*ci;const y=cr*C-ci*S;ci=cr*S+ci*C;cr=y}t+=re*re+im*im;m++}const v=t/m;all[j]+=v*w;if(Math.abs(Math.sin(a/2))<.15&&Math.abs(e)<.3)front[j]+=v})}});
   const dB=v=>10*Math.log10(v);return{F,all:all.map(v=>dB(v/W)),front:front.map(dB)}},head);await p.close();return o};
 const names=(process.env.HEADS||'browser,8,0').split(','),R=await Promise.all(names.map(run)),r=v=>v.map(x=>(x.toFixed(1)).padStart(6)).join('');console.log('Hz'.padEnd(10)+R[0].F.map(f=>String(f).padStart(6)).join(''));
 R.forEach((o,i)=>{const m=v=>(v[7]+v[8]+v[9]+v[10])/4;console.log(names[i].padEnd(10)+r(o.all)+'   level '+m(o.all).toFixed(1));if(i)console.log('  beside  '+r(o.all.map((v,k)=>v-R[0].all[k])))});
 await b.close();srv.close()});
