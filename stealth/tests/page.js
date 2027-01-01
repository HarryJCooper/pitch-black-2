/* The page itself, in Chrome, live: keys, then touch only, pausing, choosing a place, coming back. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const site=path.join(__dirname,'../site'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];fs.readFile(path.join(site,p==='/'?'index.html':p),(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(p)||'.html']||'application/octet-stream'});r.end(b);});});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function keys(b,url){
  const p=await b.newPage({viewport:{width:1280,height:800}}),bad=[];p.on('pageerror',e=>bad.push(e.stack));p.on('console',m=>m.type()==='error'&&!/Failed to load resource/.test(m.text())&&bad.push(m.text()));
  await p.goto(url);await wait(1500);await p.screenshot({path:'/tmp/page-title.png'});
  await p.click('#begin');await p.waitForFunction(()=>window.HUSH?.w,null,{timeout:40000});await p.waitForFunction(()=>!HUSH.L.pinned,null,{timeout:120000});await wait(1500);
  const at=()=>p.evaluate(()=>({x:HUSH.w.me.x,z:HUSH.w.me.z,h:HUSH.w.me.h,air:HUSH.w.me.air,clicks:HUSH.clicks,t:HUSH.t,i:HUSH.i}));
  const a=await at();await p.keyboard.press('d');await p.keyboard.press('d');await wait(900);await p.keyboard.down('w');await wait(1500);await p.keyboard.up('w');const c=await at();assert(Math.hypot(c.x-a.x,c.z-a.z)>1,'walks');assert(c.h>1,'turns');
  await p.keyboard.down(' ');await wait(700);assert((await at()).air<.99,'holds breath');await p.keyboard.up(' ');await p.keyboard.press('c');await wait(300);assert((await at()).clicks>0,'clicks');await p.screenshot({path:'/tmp/page-play.png'});
  const N=await p.evaluate(()=>{const e=HUSH.M.pb,read=()=>JSON.parse(localStorage.getItem('listener.sound')||'[]'),n=read().length;e.setLight(false);e.setLight(true);e.setLight(true);const L=read();e.setLight(false);return {more:L.length-n,last:L.at(-1)};});assert.equal(N.more,1,'one line each time the echoes go lighter');assert(N.last.when&&N.last.version&&N.last.place&&N.last.room);console.log('noted',JSON.stringify(N.last));
  await p.keyboard.press('Escape');await wait(400);assert(await p.isVisible('#menu'));const s=await at();await wait(600);assert.equal((await at()).t,s.t,'pause stops time');await p.click('#resume');await wait(500);assert((await at()).t>s.t);
  await p.click('#pause');await p.click('#quit');await p.click('#chapters summary');await p.click('#list button:nth-child(5)');await p.waitForFunction(()=>HUSH.i===4);await wait(1200);const v=await p.evaluate(()=>({say:document.querySelector('#place').textContent}));console.log('keys ok',v.say,bad);await p.close();return bad.length;
}
async function touch(b,url){
  const x=await b.newContext({viewport:{width:375,height:667},hasTouch:true,isMobile:true,deviceScaleFactor:2}),p=await x.newPage(),bad=[];p.on('pageerror',e=>bad.push(e.stack));
  await p.addInitScript(()=>{window.said=[];speechSynthesis.speak=u=>{said.push(u.text);setTimeout(()=>{u.onstart?.({});u.onend?.({});u.dispatchEvent(new Event('end'));},60);};});
  await p.goto(url);await wait(900);await p.screenshot({path:'/tmp/page-phone.png'});const c=await x.newCDPSession(p),ev=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});
  const drag=async(a,b,ms,hold=0)=>{await ev('touchStart',[a]);const n=ms<100?2:Math.round(ms/16);for(let i=1;i<=n;i++){await ev('touchMove',[[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]]);await wait(16);}if(hold)await wait(hold);await ev('touchEnd',[]);};
  await p.tap('#begin');await p.waitForFunction(()=>window.HUSH?.w,null,{timeout:40000});await wait(1500);
  await p.waitForFunction(()=>!HUSH.L.pinned&&!HUSH.frozen,null,{timeout:150000});await wait(500);
  const at=()=>p.evaluate(()=>({x:HUSH.w.me.x,z:HUSH.w.me.z,h:HUSH.w.me.h,air:HUSH.w.me.air,clicks:HUSH.clicks,t:HUSH.t,log:HUSH.log.slice(-6).map(e=>e.e)}));
  let a=await at();await drag([180,400],[270,400],120,900);let d=await at();assert(d.h>a.h+.5,'slide right turns');a=d;await drag([180,400],[180,300],120,1400);d=await at();assert(Math.hypot(d.x-a.x,d.z-a.z)>.8,'slide up walks '+JSON.stringify([a,d]));
  await ev('touchStart',[[180,400]]);await wait(1200);assert((await at()).air<.99,'stillness holds breath');await ev('touchEnd',[]);const n=(await at()).clicks||0;await drag([180,300],[180,440],70);await wait(300);assert((await at()).clicks>n,'flick down clicks');
  for(const ms of [180,320,480]){const n=(await at()).clicks||0;await wait(300);await drag([180,300],[184,440],ms);await wait(300);assert((await at()).clicks>n,'a slow flick down clicks too, '+ms+' ms');}
  for(const [to,side] of [[[270,400],'R'],[[90,400],'L'],[[180,300],'F']]){await p.evaluate(()=>{HUSH.w.stones=1;HUSH.stone=null;HUSH.throwAt=0;HUSH.log.length=0;});const q=await at();await ev('touchStart',[[180,400]]);await wait(70);await ev('touchMove',[[(180+to[0])/2,(400+to[1])/2]]);await wait(70);await ev('touchMove',[to]);await wait(25);await ev('touchEnd',[]);await wait(250);const r=await p.evaluate(()=>HUSH.log.filter(e=>e.e==='throw').map(e=>e.side));assert.deepEqual(r,[side],'a flick throws '+side);assert(Math.abs((await at()).h-q.h)<.05,'and does not turn you');await wait(1500);}
  {await p.evaluate(()=>{HUSH.w.stones=1;});const q=await at();await drag([180,400],[270,400],150,700);assert((await at()).h>q.h+.5,'a slide that stays still turns, stone or none');await p.evaluate(()=>{HUSH.w.stones=0;});}
  await ev('touchStart',[[120,400],[240,400]]);await wait(60);await ev('touchEnd',[]);await wait(500);assert(await p.isVisible('#menu'),'two fingers pause');await p.screenshot({path:'/tmp/page-pause.png'});
  const said=await p.evaluate(()=>said);console.log('touch ok; said:',said.map(s=>s.slice(0,60)),bad);await x.close();return bad.length;
}
srv.listen(0,async()=>{const url=`http://localhost:${srv.address().port}/`,b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});let n=1;
  try{const r=await Promise.allSettled([keys(b,url),touch(b,url)]);for(const q of r)if(q.reason)console.log('FAIL',q.reason.stack);n=r.some(q=>q.reason||q.value)?1:0;}finally{await b.close();srv.close();process.exit(n);}});
