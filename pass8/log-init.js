
// Writes down every sound as it starts: time on the recording's clock, name, place, gain, distance and what the player was doing.
(()=>{const seen=new WeakSet();let rows=[],mode='',scene=-9;setInterval(()=>{if(typeof PB==='undefined'||!PB.ctx)return;const G=PB.state,t=+PB.ctx.currentTime.toFixed(3);
if(G.mode!==mode||G.scene!==scene){mode=G.mode;scene=G.scene;rows.push([t,'MODE',mode,scene]);}
for(const s of PB.srcs)if(!seen.has(s)){seen.add(s);rows.push([+(s.startedAt||t).toFixed(3),s.asset||s.n,+s.x.toFixed(1),+s.z.toFixed(1),+(+s.g).toFixed(2),s.mode,+(s.dur||0).toFixed(2),!!s.loop,s.voiceLane||'']);}},25);
setInterval(()=>{if(!rows.length)return;const b=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';rows=[];fetch('/'+(window.LOGNAME||'x'),{method:'POST',body:b});},1500);})();
