// Left against right: what comes out of the headphones, and where each sound was placed. Used by tests/balance.py.
(()=>{const connect=AudioNode.prototype.connect;let L,R,cur=null;
AudioNode.prototype.connect=function(to,...a){if(to instanceof AudioDestinationNode&&this instanceof WaveShaperNode&&this.context instanceof AudioContext&&!this.__meter){
  const c=this.context,sp=c.createChannelSplitter(2);sp.__meter=true;L=c.createAnalyser();R=c.createAnalyser();L.fftSize=R.fftSize=4096;connect.call(this,sp);connect.call(sp,L,0);connect.call(sp,R,1);const z=c.createGain();z.gain.value=0;connect.call(L,z);connect.call(R,z);connect.call(z,to);cur=c;}
  return connect.call(this,to,...a);};
const l=new Float32Array(4096),r=new Float32Array(4096);let rows=[];
setInterval(()=>{if(typeof PB==='undefined'||!cur||cur.state!=='running'||PB.state.scene<0)return;L.getFloatTimeDomainData(l);R.getFloatTimeDomainData(r);let a=0,b=0;for(let i=0;i<4096;i++){a+=l[i]*l[i];b+=r[i]*r[i];}
  const live=[...PB.srcs].filter(s=>!s.dead&&!s.stopping&&s.g>.02&&s.vol),row=s=>[s.asset||s.n,s.voiceRole||'',+(s.pan?Math.sin(s.a||0)*Math.min(1,(s.d||0)/.35):0).toFixed(3),+(s.vol.gain.value).toFixed(3),s.voiceLane||'',s.fix?1:0];
  rows.push([PB.state.scene,+(a/4096).toExponential(3),+(b/4096).toExponential(3),live.map(row)]);},85);
setInterval(()=>{if(!rows.length)return;const b=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';rows=[];fetch('/balance',{method:'POST',body:b});},1500);})();
