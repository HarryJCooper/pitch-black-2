// What each place sounds like with nobody talking. Every quarter second of play: chapter, area, the room, what is
// running, whether the goal can be heard and asked for, and the level in eight octave bands. Used by tests/places.py.
(()=>{const connect=AudioNode.prototype.connect;let A,cur=null;
AudioNode.prototype.connect=function(to,...a){if(to instanceof AudioDestinationNode&&this instanceof WaveShaperNode&&this.context instanceof AudioContext&&!this.__meter){
  const c=this.context;A=c.createAnalyser();A.fftSize=8192;A.smoothingTimeConstant=0;A.__meter=true;connect.call(this,A);const z=c.createGain();z.gain.value=0;connect.call(A,z);connect.call(z,to);cur=c;}
  return connect.call(this,to,...a);};
const f=new Float32Array(4096);let rows=[];
setInterval(()=>{if(typeof PB==='undefined'||!cur||cur.state!=='running'||PB.state.scene<0)return;const G=PB.state,w=G.world||{};
  const live=[...PB.srcs].filter(s=>!s.dead&&!s.stopping&&s.g>.004);
  const talk=live.some(s=>s.voiceRole&&s.vol?.gain.value>.02);A.getFloatFrequencyData(f);const hz=cur.sampleRate/8192,b=[];
  for(let lo=88;lo<16000;lo*=2){let e=0;for(let i=Math.floor(lo/hz);i<lo*2/hz&&i<4096;i++)e+=10**(f[i]/10);b.push(+(10*Math.log10(e+1e-14)).toFixed(1));}
  rows.push([G.scene,G.area||w.area||w.phase||'',G.mode,talk?1:0,PB.roomNow||null,live.filter(s=>s.loop).map(s=>[s.asset||s.n,+((s.vol?.gain.value)||0).toFixed(3),s.mode]),G.goal?1:0,G.nav?1:0,G.goalCall?.name||'',b,(PB.me.x).toFixed(1)+','+(PB.me.z).toFixed(1)]);},250);
setInterval(()=>{if(!rows.length)return;const b=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';rows=[];fetch('/balance',{method:'POST',body:b});},1500);})();
