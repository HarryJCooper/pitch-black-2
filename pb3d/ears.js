/* Which measured ears suit this player? Needs pb3d.js, loaded. It makes sounds and keeps score; the game does the talking, so it works with no screen.
     const t = await PBEars.find(ctx, {out});       // three pairs of ears, three rounds, each against each
     t.play(0); t.play(1);                          // footsteps walk round you, starting in front and going right, then over your head, heard with the first or the second pair
     t.choose(1);                                   // which put them outside your head and in the right place? 0, 1, or null for can't tell. Next round starts
     t.done                                         // true after the last. t.fit is the answer, already in use and remembered
     const q = PBEars.check(ctx, {out});            // in front or behind? Eight goes, by ear alone
     q.play(); q.answer('front');                   // true if right. q.right of q.of, and q.done
     PB3D.load(ctx, PBEars.saved());                // next time, start with what was chosen */
'use strict';
const PBEars=(()=>{
  const KEY='pb3d.fit';
  const saved=()=>{try{const [h,e,p]=JSON.parse(localStorage.getItem(KEY));return{head:1+h/100,ear:1+e/100,profile:PB3D.heads[p]?p:PB3D.first}}catch(e){return{}}};
  const keep=f=>{try{localStorage.setItem(KEY,JSON.stringify([Math.round(((f.head??1)-1)*100),Math.round(((f.ear??1)-1)*100),f.profile??PB3D.first]))}catch(e){}};
  /* a soft scuff with every pitch in it, because ears tell front from back by the treble */
  const made=new WeakMap();
  function steps(ctx){let b=made.get(ctx);if(b)return b;const sr=ctx.sampleRate,gap=Math.round(.31*sr);b=ctx.createBuffer(1,gap*2,sr);const d=b.getChannelData(0);let s=7,p=0;const r=()=>(s=(Math.imul(1664525,s)+1013904223)>>>0)/2147483648-1;
    for(const [at,g] of [[0,.5],[gap,.42]])for(let i=0;i<.09*sr;i++){const t=i/sr,x=r();p+=.25*(x-p);d[at+i]=g*(.65*x+.9*p)*(1-Math.exp(-t/.0015))*Math.exp(-t/.02)}
    made.set(ctx,b);return b}
  function voice(ctx,{out,sound,g=1},where){
    const s=ctx.createBufferSource(),v=ctx.createGain(),n=PB3D.create(ctx);if(!n)throw new Error('Load PB3D first');s.buffer=sound||steps(ctx);s.loop=true;n.echo.value=0;s.connect(v);v.connect(n.input);n.connect(out||ctx.destination);
    const t0=ctx.currentTime,put=()=>{const [x,y,z]=where(ctx.currentTime-t0);n.positionX.setTargetAtTime(x,ctx.currentTime,.02);n.positionY.setTargetAtTime(y,ctx.currentTime,.02);n.positionZ.setTargetAtTime(z,ctx.currentTime,.02)};
    const [x,y,z]=where(0);n.positionX.value=x;n.positionY.value=y;n.positionZ.value=z;v.gain.value=0;v.gain.linearRampToValueAtTime(g,t0+.03);s.start();const every=setInterval(put,30);
    return{stop(){clearInterval(every);const t=ctx.currentTime;v.gain.cancelScheduledValues(t);v.gain.setTargetAtTime(0,t,.015);try{s.stop(t+.12)}catch(e){}setTimeout(()=>{v.disconnect();n.disconnect()},250)}}}
  const LAP=9.6,walk=t=>{t%=LAP;if(t<5.6){const a=t/5.6*2*Math.PI;return[1.5*Math.sin(a),0,-1.5*Math.cos(a)]}const a=Math.min(1,(t-5.6)/3.4)*Math.PI;return[0,1.5*Math.sin(a),-1.5*Math.cos(a)]};
  /* H3, H5 and H12 do nearly as well between them as all twenty measured heads, in a model of 136 listeners. o.heads tries others, by their place in PB3D.heads */
  async function find(ctx,o={}){
    const was={...saved()},of=o.heads||[8,9,4],won=new Map(of.map(h=>[h,0])),pairs=[];await Promise.all(of.map(PB3D.head));of.forEach((a,i)=>of.slice(i+1).forEach(b=>pairs.push(Math.random()<.5?[a,b]:[b,a])));
    for(let i=pairs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]]}
    /* most wins. If they are level, the one the player has now, or else the first in the list */
    const lead=()=>{const top=Math.max(...won.values()),l=of.filter(h=>won.get(h)===top),now=was.profile??PB3D.first;return l.includes(now)?now:l[0]};
    let on=null,k=0,asked=0,best=was.profile??PB3D.first;
    const t={round:1,of:pairs.length,done:false,lap:LAP,get fit(){return{...was,profile:t.done?best:lead()}},
      /* one lap takes `lap` seconds and then goes round again. Resolves once it is sounding */
      async play(i){if(t.done)return;const mine=++asked;t.stop();await PB3D.fit(ctx,{profile:pairs[k][i?1:0]});if(mine!==asked||t.done)return;on=voice(ctx,o,walk)},
      stop(){on?.stop();on=null},
      choose(i){if(t.done)return;asked++;t.stop();const p=pairs[k];if(i===0||i===1)won.set(p[i],won.get(p[i])+1);if(++k<pairs.length){t.round++;return}best=lead();t.done=true;keep(t.fit);PB3D.fit(ctx,t.fit)},
      /* stop half way: nothing is changed */
      cancel(){asked++;t.stop();t.done=true;PB3D.fit(ctx,{profile:best})}};
    return t}
  function check(ctx,o={}){
    const of=o.of||8,list=Array.from({length:of},(_,i)=>i%2);for(let i=of-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
    let on=null,k=0;const q={of,right:0,done:false,
      /* straight ahead or straight behind, so nothing but the shape of the ear can tell you. Loudness is shuffled, or it would give it away */
      play(){if(q.done)return;q.stop();const z=list[k]?1.5:-1.5;on=voice(ctx,{...o,g:.7+.6*Math.random()},()=>[0,0,z]);const mine=on;setTimeout(()=>{if(on===mine)q.stop()},1900)},
      stop(){on?.stop();on=null},
      answer(a){if(q.done)return false;q.stop();const ok=(a==='behind')===!!list[k];q.right+=ok;q.done=++k>=of;return ok}};
    return q}
  return{find,check,saved,keep};
})();
globalThis.PBEars=PBEars;
