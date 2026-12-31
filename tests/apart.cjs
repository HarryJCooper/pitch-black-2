/* Does what comes back from a click stay part of it?   node tests/apart.cjs
   Each answer against the click itself, both by their loudest thousandth of a second at the same ear. Too loud too late, and it is heard as a second click: a bad delay effect, as Harry put it. */
const {chromium}=require('./pw.cjs'),http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),type={'.js':'text/javascript','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');return r.end('<script src="pb3d/pb3d.js"></script><script src="pb3d/world.js"></script>')}fs.readFile(path.join(root,path.normalize(q.url.split('?')[0])),(e,b)=>{r.statusCode=e?404:200;r.setHeader('content-type',type[path.extname(q.url)]||'application/octet-stream');r.end(b)})}).listen(0,async()=>{
 const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://127.0.0.1:'+srv.address().port);
 const go=(n,world,at,o={})=>p.evaluate(async([n,world,at,o])=>{const sr=48000,S=.6,one=async o=>{const c=new OfflineAudioContext(2,S*sr,sr),w=await PBWorld.create(c,{push:1});w.load(world);w.listener(...at);w.frame(1/60);let R;for(let i=1;i<S*60;i++){const t=Math.round(i*sr/60/128)*128/sr;if(t<S)c.suspend(t).then(()=>{if(i===6)R=w.click(o);w.frame(1/60);c.resume()})}const r=await c.startRendering();return[R,r.getChannelData(0),r.getChannelData(1)]};
  const [R,l,r]=await one(o),[,l0,r0]=await one({...o,most:0}),pk=(x,a,z)=>{let e=0,m=0;const i0=Math.round(a*sr);for(let i=i0;i<z*sr;i++){e+=x(i)**2-(i>=i0+48?x(i-48)**2:0);m=Math.max(m,e)}return m},t0=Math.round(6*sr/60/128)*128/sr+.0021/* every sound waits so long for its closest echoes, from 2.75 */;
  const oL=pk(i=>l0[i],t0,t0+.02),oR=pk(i=>r0[i],t0,t0+.02);
  /* answers within 3 thousandths of each other are heard as one */
  const g=[];for(const a of R.answers.map(a=>a.wait).sort((a,b)=>a-b)){const q=g[g.length-1];if(q&&a-q.a<.003)q.z=a;else g.push({a,z:a})}
  return{n,g:g.map(({a:u,z:v})=>{const a=t0+u-.0005,z=t0+v+.012;return{ms:u*1000,level:10*Math.log10(Math.max(pk(i=>l[i]-l0[i],a,z)/oL,pk(i=>r[i]-r0[i],a,z)/oR))}})}},[n,world,at,o]);
 const seen=[],room=(x,z,o={})=>({x:[-x/2,x/2],z:[-z/2,z/2],high:3,wall:'plaster',floor:'wood',...o}),hall=room(16,16,{high:5}),board=d=>({rooms:{a:hall},props:[{x:[-2,2],z:[-d-.2,-d],high:3,mat:'plaster'}]});
 for(const d of [1,1.5,2,2.6,3.4,5])seen.push(await go('wall '+d,board(d),[0,0,0]));for(const d of [1,1.5,2,3])seen.push(await go('side '+d,board(d),[0,0,Math.PI/2]));
 for(const z of [-3,-2,-1,0])seen.push(await go('6x8 '+(z+4)+' m from the end',{rooms:{a:room(6,8)}},[0,z,0]));seen.push(await go('4x5',{rooms:{a:room(4,5)}},[0,0,0]));seen.push(await go('real 6x8',{rooms:{a:room(6,8)}},[0,-2,0],{easy:0}));
 for(const facing of [0,Math.PI])for(const easy of [1,0])seen.push(await go('him 6x12 facing '+(facing?'me':'away')+' easy '+easy,{rooms:{a:room(6,12)}},[0,4,0],{x:0,z:0,facing,easy}));
 /* and where the Antigravity thread found late ones */
 for(const [me,him,facing] of [[3,-1,0],[5,1,0],[5,-3,0],[1,-3,Math.PI]])seen.push(await go('him 6x12, '+me+' and '+him+', facing '+(facing?'me':'away'),{rooms:{a:room(6,12)}},[0,me,0],{x:0,z:him,facing}));
 /* the most each may be, by how late it is, from studies of when an echo comes apart from its sound; and a little over, for what the two ears add */
 const LINE=[[6,-3],[9,-7],[12,-11],[15,-14],[20,-20],[30,-25],[40,-30],[60,-36]],line=t=>{if(t<=6)return -3;for(let i=1;i<8;i++)if(t<=LINE[i][0]){const [a,u]=LINE[i-1],[b,v]=LINE[i];return u+(v-u)*(t-a)/(b-a)}return -36};
 let bad=0;for(const {n,g} of seen){const real=/easy 0|real/.test(n);console.log((n+(real?' (not held to it)':'')).padEnd(44),g.map(x=>x.ms.toFixed(0)+' ms '+x.level.toFixed(1)).join('  '));
  if(!real)for(const x of g)if(x.level>line(x.ms)+2.5&&x.level>-30){bad++;console.log('  too loud: '+x.ms.toFixed(0)+' ms, '+x.level.toFixed(1)+' dB, should be '+line(x.ms).toFixed(1))}}
 console.log(bad?bad+' wrong':'ok');process.exitCode=bad?1:0;await b.close();srv.close()});
