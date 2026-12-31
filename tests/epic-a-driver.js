/* Invoked by epic QA runner after normal title/play actions. Emulates button
   inputs, never mutates game state or shortcuts scene completion. */
window.epicQADrivers ||= {};
window.epicQADrivers.a=({G,held,src,fresh,t,tap,set,release,PB,opts={}})=>{
  const w=G.world;if(w?.part!=='a')return false;
  const keys=['L','M','R'];const mode=G.mode;
  const d=window.__epicADriver ||= {};
  if(d.scene!==G.scene||d.mode!==mode){d.scene=G.scene;d.mode=mode;d.last=-99;d.lastWalkAt=null;release();}
  const can=gap=>t-d.last>gap;
  // Test-only evidence: record real input positions, subsequent acquired
  // physical findings and the actual tune/answer states. No state mutation.
  const receipt=window.__earlyAReceipts ||= {interacts:[],acquired:[],tunes:[],answers:[],banks:[]};
  const record=(group,key,row)=>{if(!receipt[group].some(x=>x.key===key))receipt[group].push({key,scene:G.scene,t,...row});};
  if(w.gallery&&Array.isArray(w.foundGallery))for(const id of w.foundGallery){
    record('acquired',G.scene+':'+w.gallery+':'+id,{gallery:w.gallery,id});
  }
  if(mode==='epA-tune')record('tunes',G.scene+':'+w.round,{round:w.round,channel:w.correctChannel});
  if(mode==='epA-bells'&&w.phase==='answer')record('answers',G.scene+':'+w.round,{round:w.round,pattern:w.pattern.slice(),learned:w.calls?.[w.round===4?2:1]?.slice(),wired:!!w.wired});
  if(mode==='epA-valve'&&w.phase==='valve'&&w.valves?.some(x=>!x.settled))
    record('banks',G.scene+':'+w.bank,{bank:w.bank,relief:!!w.relief,pressures:w.valves.map(x=>({side:x.side,pressure:x.pressure}))});
  if(mode==='walk'&&w.phase==='gallery'){
    // Default route goes straight to the audible exit. For optional discovery
    // QA, use actual navigation and Interact in both side galleries.
    const explore=!!(opts.epicExplore||window.__directorExplore), found=w.foundGallery||[];
    const item=explore?(w.landmarks||[]).find(f=>!found.includes(f.id)):null;
    if(item&&w.near===item.id){release();if(can(.65)){
      record('interacts',G.scene+':'+w.gallery+':'+item.id,{gallery:w.gallery,id:item.id,x:PB.me.x,z:PB.me.z,fx:item.x,fz:item.z,distance:PB.rel(item.x,item.z).d,sight:PB.map?.sight(PB.me,item)===true});
      tap('I');d.last=t;
    }return true;}
    const goal=item&&PB.map?PB.map.route(item):(G.nav||G.goal);
    if(!item&&G.goal?.confirm&&PB.rel(G.goal.x,G.goal.z).d<G.goal.confirmRadius-.08){release();if(can(.5)){tap('I');d.last=t;}return true;}
    if(!goal){release();return true;}
    const p=PB.rel(goal.x,goal.z);window.__optionalNavDebug={goal,item:item?.id,angle:p.a,distance:p.d,visible:PB.map?.sight(PB.me,goal),at:t};
    const dt=Math.max(.016,Math.min(.5,t-(d.lastWalkAt??(t-.025))));d.lastWalkAt=t;const tol=Math.max(.14,Math.min(.5,dt*1.75*.63));
    set('Z',false);set('F',Math.abs(p.a)<tol);set('L',p.a<-tol);set('R',p.a>tol);
    return true;
  }
  if(mode==='epA-docket'){if(can(.5)){tap('I');d.last=t;}return true;}
  if(mode==='epA-valve'){
    for(const k of keys)set(k,w.phase==='valve'&&keys[w.target]===k);return true;
  }
  if(mode==='epA-rail'||mode==='epA-footway'){
    // Cross after the live lane clears; move to an adjacent safe lane when necessary.
    const safe=w.safe||[];const clocks=w.clocks||[];
    const current=w.lane;
    if(safe[current])set('F',true);
    else{
      set('F',false);
      if(can(.35)){
        const viable=safe.map((v,i)=>v?i:-1).filter(i=>i>=0);
        if(viable.length){viable.sort((a,b)=>Math.abs(a-current)-Math.abs(b-current));tap(viable[0]<current?'L':'R');d.last=t;}
      }
    }
    return true;
  }
  if(mode==='epA-tune'){
    set('Z',w.channel===w.correctChannel);
    if(w.channel!==w.correctChannel&&can(.3)){tap(w.channel<w.correctChannel?'R':'L');d.last=t;}return true;
  }
  if(mode==='epA-bells'){
    if(w.phase==='answer'&&can(.3)&&w.answered!==undefined&&w.answered<w.pattern.length){tap(keys[w.pattern[w.answered]]);d.last=t;}return true;
  }
  if(mode==='epA-arch'){set('F',!!w.safe);return true;}
  if(mode!=='choice')d.choiceAt=0;
  if(mode==='choice'){d.choiceAt||=t;if(can(.65)&&t-d.choiceAt>=(opts.choiceWait||0)){tap(opts.epicRight?'R':'L');d.last=t;}return true;}
  return false;
};

/* Quiet ground, in any chapter: walk only while something louder covers the steps.
   The opening also visits what can be found when EPIC_EXPLORE is set. */
window.epicQuietWalk=({G,t,tap,set,release,PB},goal)=>{
  const w=G.world,q=w.quiet,d=window.__quietDriver ||= {last:-9};
  if(d.last>t+1||d.free>t+1){d.last=-9;d.free=t;}   // the clock starts again with each chapter
  if(!goal){release();return;}
  if(G.goal?.confirm&&goal===G.goal&&PB.rel(G.goal.x,G.goal.z).d<G.goal.confirmRadius-.1){release();if(t-d.last>.5){tap('I');d.last=t;}return;}
  const to=PB.map.route(goal),p=PB.rel(to.x,to.z),still=q&&q.inside&&!q.covered&&(!q.guard||Math.hypot(q.guard.x-PB.me.x,q.guard.z-PB.me.z)<(q.masked===false?q.reach+1:Math.max(14,q.reach*.62)));
  // Nothing to hide under: wait a little, then send him somewhere else.
  if(!still)d.free=t;else if(q.masked===false&&t-(d.free||0)>4&&t-d.last>8){tap('I');d.last=t;}
  set('Z',false);set('F',!still&&Math.abs(p.a)<.2);set('L',p.a<-.12);set('R',p.a>.12);
};
window.epicQADrivers.yard=o=>{
  const {G,t,tap,release,PB,opts={}}=o,w=G.world,d=window.__quietDriver ||= {last:-9};
  if(G.mode!=='walk')return false;
  const item=(opts.epicExplore||opts.epicRight)&&w.phase==='explore'?(G.surveyLandmarks||[]).find(f=>!w.found.includes(f.id)):null;
  if(item&&w.near===item.id){release();if(t-d.last>.6){tap('I');d.last=t;}return true;}
  window.epicQuietWalk(o,item||G.goal);return true;
};
{const a=window.epicQADrivers.a;window.epicQADrivers.a=o=>{if(o.G.mode==='walk'&&o.G.world?.quiet){window.epicQuietWalk(o,o.G.goal);return true;}return a(o);};}
