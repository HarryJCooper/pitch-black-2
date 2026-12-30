// Finds Playwright: PLAYWRIGHT_MODULE, then a normal install, then the shared copy on the original Mac.
let found;for(const p of [process.env.PLAYWRIGHT_MODULE,'playwright',require('os').homedir()+'/Code/WebCode/temp_pwa_fork/node_modules/playwright'].filter(Boolean)){try{found=require(p);break;}catch(e){}}
if(!found)throw Error('Playwright not found. Run "npm install" in the project folder.');
// If the room acoustics give up, the game plays on without them, so any test that saw it happen must fail (PB.acoustics.failed).
let gaveUp='';const watch=p=>p.on('console',m=>{const t=m.text();if(t.includes('Acoustic world:')&&!gaveUp){gaveUp=t;console.error('ROOM ACOUSTICS SWITCHED OFF',t);}});
process.on('exit',code=>{if(gaveUp&&!process.env.ACOUSTICS_MAY_FAIL&&!code)process.exitCode=7;});
module.exports=new Proxy(found,{get(o,k){const v=o[k];if(!['chromium','firefox','webkit'].includes(k)||!v)return v;return new Proxy(v,{get(e,n){const f=e[n];if(typeof f!=='function')return f;
  if(n!=='launch')return f.bind(e);return async(...a)=>{const b=await f.apply(e,a),page=b.newPage.bind(b),ctx=b.newContext.bind(b);
    b.newPage=async(...x)=>{const p=await page(...x);watch(p);return p;};b.newContext=async(...x)=>{const c=await ctx(...x);c.on('page',watch);return c;};return b;};}});}});
