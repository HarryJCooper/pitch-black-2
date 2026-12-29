/* The spoken pause menu, by touch alone: flick to the hearing switch, double tap, and the old ears are in use. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const assert=require('assert'),site=path.join(__dirname,'../site'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'};
const got=[];const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(/heads/.test(p))got.push(p);fs.readFile(path.join(site,p==='/'?'index.html':p),(e,b)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(p)||'.html']||'application/octet-stream'});r.end(b);});});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
srv.listen(0,async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),x=await b.newContext({viewport:{width:375,height:667},hasTouch:true,isMobile:true}),p=await x.newPage(),bad=[];p.on('pageerror',e=>bad.push(e.stack));
 await p.addInitScript(()=>{window.said=[];speechSynthesis.speak=u=>{said.push(u.text);setTimeout(()=>{u.onstart?.({});u.onend?.({});u.dispatchEvent(new Event('end'));},60);};});
 await p.goto(`http://localhost:${srv.address().port}/`);await wait(900);await p.tap('#begin');await p.waitForFunction(()=>window.HUSH?.w,null,{timeout:40000});await wait(2500);console.log('heads',got);
 await p.evaluate(()=>{window.fits=[];const f=PB3D.fit;PB3D.fit=(c,o)=>{fits.push(o.profile);return f(c,o);};document.querySelector('#pause').click();});await wait(500);
 // browse the spoken pause menu by flicking until the switch is reached, then double tap
 const c=await x.newCDPSession(p),ev=(t,a)=>c.send('Input.dispatchTouchEvent',{type:t,touchPoints:a.map(([x,y],id)=>({x,y,id}))});
 const flick=async()=>{await ev('touchStart',[[100,400]]);await wait(16);await ev('touchMove',[[190,400]]);await wait(16);await ev('touchMove',[[280,400]]);await ev('touchEnd',[]);await wait(450);};const tap=async()=>{await ev('touchStart',[[180,400]]);await wait(40);await ev('touchEnd',[]);};
 for(let i=0;i<9;i++){await flick();if(/Older hearing/.test(await p.evaluate(()=>said.at(-1))))break;}
 await tap();await wait(110);await tap();await wait(1500);
 const r=await p.evaluate(()=>({said:said.at(-1),fits,on:document.querySelector('#oldears').checked}));await b.close();srv.close();
 assert(/Older hearing.*, on$/.test(r.said),'the switch is reached and read: '+r.said);assert.deepEqual(r.fits,[0]);assert(r.on&&got.some(f=>/D1/.test(f)));assert(!bad.length,bad.join());console.log('menus ok');process.exit(0);});
