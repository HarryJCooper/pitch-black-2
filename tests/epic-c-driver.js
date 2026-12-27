/* C late-act QA input driver. All traversal passes through live movement,
   patrol, signal-choice, crane timing and balance mechanics. */
'use strict';
window.epicQADrivers ||= {};
window.epicQADrivers.c=({G,held,src,fresh,t,tap,set,release,PB,opts={}})=>{
 const w=G.world,m=G.mode;if(w?.part!=='c')return false;
 const d=window.__epicCDriver ||= {last:-99};
 const phase=[G.scene,m,w.section,w.index,w.lane,w.stage].join(':');
 if(d.phase!==phase){d.phase=phase;d.last=-99;release();}
 function axes(l,r,f,b=false){set('L',l);set('R',r);set('F',f);set('B',b);}
 if(m==='walk'&&G.goal){
  if(opts.lateExplore&&w.phase==='tower-deck'&&!w.discoveries?.includes('tower-wind-flag')){
    const goal=w.discoveryClues?.find(x=>x.id==='tower-wind-flag');
    if(goal){if(w.near===goal.id&&PB.map.sight(PB.me,goal)){release();if(t-d.last>.65){(window.__lateRouteQA||=[]).push({kind:'tower-flag',x:PB.me.x,z:PB.me.z,d:PB.rel(goal.x,goal.z).d,t});tap('I');d.last=t;}return true;}
      const p=PB.rel(PB.map.route(goal).x,PB.map.route(goal).z),dt=Math.max(.016,Math.min(.48,t-(d.walkAt??t-.025)));d.walkAt=t;const tol=Math.max(.14,Math.min(.48,dt*1.75*.65));set('Z',false);axes(p.a<-tol,p.a>tol,Math.abs(p.a)<tol);return true;}
  }
  if(G.goal.confirm&&PB.rel(G.goal.x,G.goal.z).d<G.goal.confirmRadius&&(!PB.map||PB.map.sight(PB.me,G.goal))){release();if(t-d.last>.45){tap('I');d.last=t;}return true;}const q=G.goal.listen?G.goal:(G.nav||G.goal),p=PB.rel(q.x,q.z);set('Z',!!q.listen&&Math.abs(p.a)<.12);set('F',!q.listen&&Math.abs(p.a)<.12);set('L',p.a<-.12);set('R',p.a>.12);return true;}
 if(m==='epc-hunt'){
  if(w.recovering){release();return true;}
  if(opts.lateExplore&&w.section===2&&w.serviceAvailable&&!w.serviceUsed){
    const point=(x,y)=>{const dx=x-w.x,dy=y-w.y;axes(dx<-.19,dx>.19,dy>.27,dy<-.27);};
    if(!w.serviceGate){
      if(Math.abs(w.y-6.5)<.45&&w.x>=2.3){release();if(t-d.last>.6){(window.__lateRouteQA||=[]).push({kind:'walkway-gate',x:w.x,y:w.y,t});tap('I');d.last=t;}}
      else point(2.6,6.5);
    }else if(w.y<9&&w.x<7.6){point(7.8,6.5);}
    else if(w.y<21.6){point(7.8,22);}
    else {point(2.7,22);}
    if(w.inService&&w.y>10&&w.y<18&&!d.midRecorded){d.midRecorded=true;(window.__lateRouteQA||=[]).push({kind:'walkway-mid',x:w.x,y:w.y,t});}
    return true;
  }
  if(opts.lateExplore&&w.serviceUsed&&!d.exitRecorded){d.exitRecorded=true;(window.__lateRouteQA||=[]).push({kind:'walkway-exit',x:w.x,y:w.y,t});}
  const distance=Math.hypot(w.x-w.guardX,w.y-w.guardY);
  const guardNear=Math.abs(w.y-w.guardY)<10;
  const desired=(w.guardX>=0?-1:1)*2.6;
  const needQuiet=distance<8.5&&!w.cover;
  if(!d.noBolt&&w.bolt&&w.y>2&&distance<7.5&&t-d.last>.65){tap('A');d.last=t;}
  if(w.crouch!==needQuiet&&t-d.last>.65){tap('Z');d.last=t;}
  axes(guardNear&&w.x>desired+.32,guardNear&&w.x<desired-.32,true);
  return true;
 }
 if(m==='epc-signal'){if(w.ready&&t-d.last>.65){tap('LMR'[w.order.indexOf(w.target)]);d.last=t;}return true;}
 // 1.5: walk under the bells together, then share the counterweight and let go after two knocks.
 if(m==='epc-passage'){axes(false,false,true);return true;}
 if(w.phase==='hand-brace'&&w.ready){release();return true;}
 if(m==='epc-span'){
   const lean=w.lean||0, correction=Math.abs(lean)>.18;
   axes(correction&&lean>0,correction&&lean<0,Math.abs(lean)<.32);
   return true;
 }
 if(m==='epc-catch'){if(w.ready&&w.target&&t-d.last>.64){tap(w.target);d.last=t;}return true;}
 if(m==='epc-rail'&&w.phase==='handrail'){
  const target=w.side*2.4;
  axes(w.x>target+.25,w.x<target-.25,Math.abs(w.x-target)<.6&&w.canTap!==false&&!w.waitingForRelease);
  return true;
 }
 if(m==='epc-cross'){
   axes(false,false,!w.locked&&w.open&&(w.remaining>(w.len-w.y)/1.83+.1||w.y>.2));
   return true;
 }
 if(m==='epc-rail'&&w.phase==='dispatch'){
   const dx=w.targetX-w.x;axes(dx<-.23,dx>.23,Math.abs(dx)<.8);return true;
 }
 if(m==='choice'&&w.phase==='capsule-choice'){if(t-d.last>.65){tap('L');d.last=t;}return true;}
 return false;
};
