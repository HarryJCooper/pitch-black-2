// For tests/padded.cjs: crosses the padded hall by standing aside and walking when the listener is far off. It never throws.
(()=>{const k=setInterval(()=>{const D=window.epicQADrivers;if(!D?.d||typeof PB==='undefined')return;clearInterval(k);const old=window.epicQuietWalk;let leg=0;
 window.epicQuietWalk=(o,goal)=>{const {G,t,tap,set,release}=o,w=G.world,g=w.quiet?.guard;if(w.area!=='Padded hall'||!g)return old(o,goal);if(t<.5)leg=0;const m=PB.me,near=p=>Math.hypot(p.x-m.x,p.z-m.z)<.7,L={x:-7.8,z:-10.5},R={x:8,z:-20},down=g.z<(w.__z??g.z)-.001;w.__z=g.z;
  const go=p=>{const q=PB.map.route(p),r=PB.rel(q.x,q.z);set('Z',false);set('F',Math.abs(r.a)<.2);set('L',r.a<-.12);set('R',r.a>.12);};
  if(leg===0){if(g.z<-14.5&&(down||g.z<-19)||m.z<-3.4){leg=1;}else return release();}
  if(leg===1){if(near(L))leg=2;else return go(L);}
  if(leg===2){if(g.z<-19.5&&g.x<0&&(down||g.z<-21.8))leg=3;else return release();}
  if(leg===3){if(near(R))leg=4;else return go(R);}
  if(leg===4){if(g.z>-13)leg=5;else return release();}
  if(PB.rel(goal.x,goal.z).d<(G.goal.confirmRadius||2)-.1){release();tap('I');return;}go(goal);};},20);})();
