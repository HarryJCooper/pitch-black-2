window.epicQADrivers ||= {};
window.epicQADrivers.d=({G,held,src,fresh,t,tap,set,release,PB,opts={}})=>{
 const w=G.world;if(w?.part!=='d')return false;
 const d=window.__epicDDriver ||= {};
 if(d.mode!==G.mode||d.scene!==G.scene){d.mode=G.mode;d.scene=G.scene;d.last=-99;release();}
 if(G.mode==='arena')return false; // Existing real free-moving-combat QA controller handles the optional fight.
 if(G.mode==='walk'&&G.goal){
   if(opts.lateExplore&&w.evidencePlate?.ready&&!w.evidencePlate.posted&&w.phase==='walk'){
     const goal=w.evidencePlate, p=PB.rel(goal.x,goal.z);
     if(w.near==='ward-correction'&&PB.map.sight(PB.me,goal)){release();if(t-d.last>.6){(window.__lateRouteQA||=[]).push({kind:'ward-plate',x:PB.me.x,z:PB.me.z,d:p.d,t});tap('I');d.last=t;}return true;}
     const path=PB.map.route(goal),v=PB.rel(path.x,path.z),dt=Math.max(.016,Math.min(.48,t-(d.walkAt??t-.025)));d.walkAt=t;const tol=Math.max(.13,Math.min(.47,dt*1.75*.65));
     set('Z',false);set('F',Math.abs(v.a)<tol);set('L',v.a<-tol);set('R',v.a>tol);return true;
   }
   const q=G.goal.listen?G.goal:(G.nav||G.goal),p=PB.rel(q.x,q.z),aligned=Math.abs(p.a)<.12;
   set('Z',!!q.listen&&aligned);set('F',!q.listen&&aligned);set('L',p.a<-.12);set('R',p.a>.12);return true;
 }
 if(G.mode==='epD-record'&&w.phase==='answer'&&t-d.last>.4){
   const {first,second,played}=w.record;
   tap(played.indexOf(first)<played.indexOf(second)?'L':'R');d.last=t;return true;
 }
 if(G.mode==='choice'&&t-d.last>.6){let decision='L';if(opts.epicFight&&G.choiceKind==='ward-exit')decision='R';if(opts.epicRight&&G.choiceKind==='ward-record')decision='R';tap(decision);d.last=t;return true;}
 return false;
};
