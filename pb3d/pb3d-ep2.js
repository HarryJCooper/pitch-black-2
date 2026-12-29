/* Adds "Our own 3D sound" to episode 2's Headphone renderer menu. Load it straight after engine.js.
   Nothing changes until it is chosen. If it cannot start, the browser's own 3D sound carries on. */
'use strict';
(()=>{
  const ID='pb3d',KEY='pbcommercial.profile',old={load:PBHRTF.load,select:PBHRTF.select,create:PBHRTF.create,selected:Object.getOwnPropertyDescriptor(PBHRTF,'selected').get};
  let on=false,space=null,sent='',faced=NaN;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),limit=(p,ms)=>{let k;return Promise.race([p,new Promise((_,no)=>k=setTimeout(()=>no(new Error('Our own 3D sound took too long to load')),ms))]).finally(()=>clearTimeout(k))};
  const fit=()=>{try{const [h,e,p]=JSON.parse(localStorage.getItem('pb3d.fit'));return{head:1+h/100,ear:1+e/100,profile:p}}catch(e){return{}}};
  const unavailable=new WeakSet();
  const failed=ctx=>{
    unavailable.add(ctx);
    if(ctx!==PB.ctx||!on)return;
    PB.replaceFailedPanners(ctx);
    PBHRTF.deviceChanged(ctx);
  };
  PBHRTF.prepareDevice=async ctx=>{
    await limit(PB3D.load(ctx,fit(),failed),8000);
    unavailable.delete(ctx);
  };
  PBHRTF.deviceFailed=ctx=>on&&unavailable.has(ctx);
  PBHRTF.markUnavailable=failed;
  PBHRTF.deviceChanged=ctx=>{
    if(!on||ctx!==PB.ctx)return;
    const status=document.getElementById('hrtf-status');
    if(status)status.textContent=unavailable.has(ctx)?
      'Using standard 3D sound for now. Reconnect in Pause to retry your selected profile.':
      PBHRTF.info[ID]+' selected.';
  };
  const ready=()=>PB.ctx?PBHRTF.prepareDevice(PB.ctx):Promise.resolve();
  // how big a sound is (0 a point, 1 all round), and which sounds carry their travel time, so they change pitch as they pass
  const size=n=>/^quad(_idle|_hard|_start)?$/.test(n)?.7:/^quad_tyre/.test(n)?.35:/^(queen|mega$)/.test(n)?.3:/^(wind|fire|fountain|market|ep_flood|ep_rail)/.test(n)?.45:0, passes=n=>/^(quad|mega|ride_post)/.test(n)?1:0;
  PBHRTF.info[ID]='Our own 3D sound';
  Object.defineProperty(PBHRTF,'selected',{configurable:true,get:()=>on?ID:old.selected()});
  PBHRTF.load=(id,sr)=>id===ID?Promise.resolve():old.load(id,sr);
  PBHRTF.select=async(id,sr)=>{if(id===ID){await ready();on=true;sent='';return id}const r=await old.select(id,sr);on=false;return r};
  PBHRTF.create=(ctx,src)=>{
    if(!on)return old.create(ctx);const n=!unavailable.has(ctx)&&PB3D.ready(ctx)?PB3D.create(ctx):null;if(!n)return null;   // null: engine.js uses the browser's panner
    n.profile=ID;
    // A source behind a screen can have a different early reflection
    // send as well as the late decay from the room convolver.
    n.echo.value=clamp(src?.earlyReflections??1,0,1);
    const name=src?.asset||src?.n||'';n.output.gain.value*=/^(quad|wind)/.test(name)?.8:/^st_/.test(name)?1.2:1;   // matched to the standard sound in full recordings, so the two can be compared fairly
    n.width.value=size(name);n.travel.value=passes(name);return n};
  /* engine.js asks here when it changes room: our late tail in place of its own, and echoes from the walls */
  PBHRTF.room=(ctx,secs,wet,dark,near)=>{space={secs,wet,dark,near};sent='';if(!on||unavailable.has(ctx)||!PB3D.ready(ctx))return null;walls(ctx);PB3D.heading(ctx,PB.me.h);faced=PB.me.h;return PB3D.tail(ctx,secs,dark,near)};
  function walls(device=PB.ctx){
    if(PB.acoustics?.active)return; // the acoustic world knows the real walls
    const {secs,wet,dark,near}=space,open=secs<=.55&&wet<=.13,half=clamp(near*343*.8,2.2,12),r={left:half,right:half,front:half,back:half,up:clamp(half*.8,2.2,9),down:1.5,walls:open?0:Math.min(.6,wet*1.4),floor:open?.4:Math.min(.6,.2+wet),hz:clamp(dark*1.6,2500,9000)};
    if(PB.map?.clear&&!open)for(const [k,dx,dz] of [['left',-1,0],['right',1,0],['front',0,-1],['back',0,1]]){let d=0;while(d<12&&PB.map.clear(PB.me.x+dx*(d+.4),PB.me.z+dz*(d+.4)))d+=.4;r[k]=d+.6}   // the real walls, so a side passage can be heard opening
    // Nobody stands exactly halfway. Two walls at the same distance answer in the same instant and a voice from straight ahead is doubled.
    if(Math.abs(r.left-r.right)<.8){const m=(r.left+r.right)/2;r.left=m*.84;r.right=m*1.16}
    const s=JSON.stringify(r);if(s!==sent){sent=s;PB3D.room(device,r)}
  }
  setInterval(()=>{if(!on||!space||unavailable.has(PB.ctx)||PB.ctx?.state!=='running'||!PB3D.ready(PB.ctx))return;walls();const h=PB.me.h;if(!(Math.abs(h-faced)<.02)){faced=h;PB3D.heading(PB.ctx,h)}},100);
  const start=PB.start;PB.start=async(...a)=>{
    const active=start(...a),device=PB.ctx;
    if(on&&!PB3D.ready(device)&&!unavailable.has(device)){
      await Promise.all([active,ready().catch(()=>failed(device))]);
    }
    return active;
  };
  const menu=document.getElementById('hrtf-profile');if(menu){menu.add(new Option(PBHRTF.info[ID],ID));
    addEventListener('DOMContentLoaded',()=>{try{if(localStorage.getItem(KEY)===ID){menu.value=ID;menu.dispatchEvent(new Event('change'))}}catch(e){}})}
})();
