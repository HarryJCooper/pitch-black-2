/* A room whose ring is kept by direction: does the ring stay where it is as you turn, does nothing click, and does it come through a doorway as loudly as before?
   node tests/turn.cjs [ENGINE_ROOT] */
const {chromium,webkit}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await(process.env.WEBKIT?webkit:chromium).launch(),p=await b.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);process.exitCode=1});p.on('console',m=>{if(m.type()!=='log')console.log(m.text())});await p.goto('http://127.0.0.1:'+srv.address().port);
 const r=await p.evaluate(async()=>{const sr=48000,n=19680,q=9600,m=60000;let s=1;const rnd=()=>(s=s*16807%2147483647)/1073741824-1;
  /* everything comes from the right-hand wall, 60 degrees wide, level with the ears */
  const file=(name,by)=>{const pcm=new Int16Array((4*n+m+16*q)*2),parts=[],dirs=[];let at=0;const f=i=>9000*Math.exp(-6.9*i/sr/1.2);for(let i=0;i<5;i++){const k=i<4?n:m;parts.push([at*4,k,.05,.1]);for(let j=0;j<k;j++)for(let c=0;c<2;c++)pcm[(at+j)*2+c]=f(j)*rnd();at+=k}
   for(let i=0;i<4;i++){for(let k=0;k<4;k++)dirs.push([(at+k*q)*4,q,.05]);for(let j=0;j<q;j++){const v=f(j)*rnd(),a=Math.PI/2+Math.PI/6*rnd(),x=[1,Math.cos(a),Math.sin(a),Math.cos(2*a),Math.sin(2*a),Math.cos(3*a),Math.sin(3*a),0];x.forEach((g,c)=>{pcm[(at+(c>>1)*q+j)*2+(c&1)]=v*g})}at+=4*q}
   PBWorld.keepEchoes({rate:sr,rooms:{[name]:by?{parts,dirs}:{parts}}},pcm.buffer)};s=1;file('now',false);s=1;file('by',true);
  const room=(echo,x=0)=>({x:[x-9,x+9],z:[-15,15],high:12,wall:{soak:[.97,.97,.97],stop:[30,40,50]},floor:'carpet',secs:1.2,echo}),map=echo=>({rooms:{a:room(echo)}});
  const dB=x=>10*Math.log10(x+1e-20),go=async(world,at,S,o,turn)=>{const c=new OfflineAudioContext(2,sr*S,sr),k=c.createBuffer(1,sr*S,sr),d=k.getChannelData(0);s=77;if(o.hiss)for(let i=0;i<d.length-sr;i++)d[i]=.1*rnd();else if(o.tone)for(let i=0;i<d.length;i++)d[i]=.1*Math.sin(2*Math.PI*o.tone*i/sr);else d[4800]=1;
    const w=await PBWorld.create(c,{push:0,...o.w});w.load(world);w.listener(...at);if(o.light)w.setLight(true);for(let i=0;i<4;i++)w.frame(1/60);const v=w.play(k,{ref:1,g:1,x:0,z:-2,y:1.5,echo:0,...o.at});v.node.onended=null;w.frame(1/60);
    for(let t=1/60;t<S-.05;t+=1/60)c.suspend(Math.ceil(t*sr/128)*128/sr).then(()=>{if(turn)w.listener(at[0],at[1],turn(t));if(o.mid)o.mid(w,t);w.frame(1/60);c.resume()});const y=await c.startRendering();return[y.getChannelData(0),y.getChannelData(1),w]};
  const E=(x,a,z)=>{let e=0;for(let i=Math.round(a*sr);i<z*sr;i++)e+=x[i]**2;return dB(e)},out={};
  for(const k of ['now','by'])for(const h of [0,90,180,270]){const [l,R]=await go(map(k),[0,0,h*Math.PI/180],.6,{});out[k+h]=[E(l,.13,.24),E(R,.13,.24)].concat(E(R,.13,.24)-E(l,.13,.24),E(R,.35,.5)-E(l,.35,.5))}
  {const [l,R]=await go(map('by'),[0,0,0],.6,{light:true});out.light=[E(l,.13,.24),E(R,.13,.24),E(R,.13,.24)-E(l,.13,.24),0]}
  /* a low hum, so that a click stands out above it: the loudest 8 thousandths of a second above 6 kHz, standing still, turning, and with the lighter setting coming and going */
  const top=x=>{let y=0,a=0,b=0,c=0,w=-200;const k=1-Math.exp(-2*Math.PI*6000/sr),e=[];for(let i=0;i<x.length;i++){a+=k*(x[i]-a);const u=x[i]-a;b+=k*(u-b);const v=u-b;c+=k*(v-c);y+=(v-c)**2;if(i%384===383){e.push(y);y=0}}for(let i=Math.round(1.5*sr/384);i<e.length-20;i++)w=Math.max(w,dB(e[i]));return w};
  for(const k of ['now','by']){out[k+'Hum']=[];for(const [turn,o] of [[null,{}],[t=>t<1?0:(t-1)*3,{}],[t=>t<1?0:Math.sin((t-1)*9)*1.5,{}],[null,{mid:(w,t)=>{const on=t>2&&t<2.7;if(!!w.light!==on)w.setLight(on)}}]]){const [l]=await go(map(k),[0,0,0],3.5,{tone:220,...o},turn);out[k+'Hum'].push(top(l))}}
  /* from the room beside, through an open door */
  const two=echo=>({rooms:{a:room(echo),b:{x:[9.2,15],z:[-3,3],high:3,wall:'plaster',floor:'wood'}},doors:[{a:'a',b:'b',x:9.1,z:0,w:1.2,axis:'x'}]});
  for(const k of ['now','by']){const [l,R,w]=await go(two(k),[12,0,-Math.PI/2],2.5,{hiss:true,at:{x:0,z:9,y:1.5}});out[k+'Door']=[E(l,1.55,1.9),E(R,1.55,1.9),E(l,.8,1.4),E(R,.8,1.4)]}
  /* and walking through it */
  for(const k of ['now','by']){const [l,R]=await go(two(k),[12,0,-Math.PI/2],5,{hiss:true,at:{x:0,z:9,y:1.5},mid:(w,t)=>w.listener(12-Math.max(0,t-1)*1.6,0,-Math.PI/2)});const L=[];for(let t=.8;t<3.9;t+=.05)L.push(dB(10**(E(l,t,t+.1)/10)+10**(E(R,t,t+.1)/10)));out[k+'Walk']=[Math.max(...L.slice(1).map((v,i)=>Math.abs(v-L[i]))),L[0],L[L.length-1]]}
  return out});
 for(const [k,v] of Object.entries(r))console.log(k.padEnd(9),v.map(x=>x.toFixed(1)).join('  '));
 const side=k=>r[k][2],bad=[],ok=(c,t)=>{if(!c)bad.push(t)};ok(side('by0')>6&&side('by180')<-6,'the ring is on the right, and on the left when you turn round');ok(Math.abs(side('by90'))<2&&Math.abs(side('by270'))<2,'and ahead or behind it is in both ears');ok(side('light')>6,'the lighter setting too');ok(Math.abs(r.by0[3])<2,'the long end is all round');
 ok(Math.max(...r.byHum)<Math.max(r.byHum[0],r.nowHum[0])+3||Math.max(...r.byHum)<Math.max(...r.nowHum)+1,'nothing clicks');ok(Math.abs(r.byDoor[0]+r.byDoor[1]-r.nowDoor[0]-r.nowDoor[1])<4,'as loud through a door');ok(r.byWalk[0]<r.nowWalk[0]+1,'no step on the way in');
 console.log(bad.length?'WRONG: '+bad.join('; '):'ok');if(bad.length)process.exitCode=1;await b.close();srv.close()});
