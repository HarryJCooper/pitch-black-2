/* The opening and the strange places. Drives the real controls and never changes the game. */
window.epicQADrivers.e=o=>{
  const {G,t,tap,set,release,PB,opts={}}=o,w=G.world,d=window.__eDriver ||= {last:-9};
  const go=goal=>window.epicQuietWalk(o,goal),press=k=>{release();if(t-d.last>.6){tap(k);d.last=t;}return true;};
  if(G.mode==='bells'){if(w.answer>=0&&t-d.last>.25){tap('LMR'[w.answer]);d.last=t;}return true;}
  if(G.mode==='epe-pull'){set('F',true);return true;}
  if(G.mode==='epb-knock')return press('I');
  if(G.mode==='epb-bearing')return window.epicQADrivers.b({...o,G:{...G,world:{...w,part:'b'}}});
  if(G.mode!=='walk')return false;
  if(['explore','yard'].includes(w.phase))return window.epicQADrivers.yard(o);
  if(w.phase==='clear'||w.phase==='tune'){go(G.goal);return true;}
  // In the tank, strike a pipe once and cross under the noise.
  if(w.phase==='tank'){
    if(!w.strikes){if(/^pipe/.test(w.near||''))return press('I');if(PB.me.z<-3.5||d.toPipe){d.toPipe=true;go({x:-10.4,z:-7.6});return true;}go({x:-9,z:-1});d.toPipe=PB.me.x<-7;return true;}
    if(/^pipe/.test(w.near||'')&&!w.quiet?.covered)return press('I');
  }
  if(opts.epicExplore||opts.epicRight){
    const done=f=>w.found?w.found.includes(f.id):f.found;
    const f=(G.surveyLandmarks||[]).find(f=>!done(f));
    if(f){if(w.near===f.id)return press('I');go(f);return true;}
  }
  go(G.goal);return true;
};
