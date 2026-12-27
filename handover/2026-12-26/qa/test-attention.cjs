/* Deterministic production-engine AudioParam scheduling check, not an auditory/safety listening verdict.
  node test-attention.cjs path/to/engine.js [baseline] */
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const engine=process.argv[2]||'engine.js', baseline=process.argv[3]==='baseline';
class Param{constructor(){this.value=1} setTargetAtTime(v){this.value=v}}
class Node{constructor(){for(const v of 'gain threshold ratio attack release frequency Q positionX positionY positionZ playbackRate'.split(' '))this[v]=new Param()}connect(n){return n}disconnect(){}start(){}stop(){}}
class AC{constructor(){this.state='running';this.currentTime=0;this.destination=new Node()} }
for(const n of ['createDynamicsCompressor','createGain','createWaveShaper','createBiquadFilter','createPanner','createBufferSource'])AC.prototype[n]=()=>new Node();
const g={window:{AudioContext:AC},performance:{now:()=>0},requestAnimationFrame(){},PBHRTF:{create:()=>null},navigator:{userAgent:'deterministic'},console};
vm.createContext(g);const src=fs.readFileSync(engine,'utf8');assert.equal(src.split('Object.assign(PB, { start,').length,2);vm.runInContext(src.replace('Object.assign(PB, { start,',"PB.fixture=(n)=>buf[n]={duration:1,numberOfChannels:1,length:48000};Object.assign(PB, { start,"),g);const p=vm.runInContext('PB',g);
p.start();p.index={};p.loops={};p.lines={npc:['finn','Continue.'],ear:['ear','Here.']};for(const n of ['v_npc','v_ear','step0']){p.index[n]=[1,0,1];p.fixture(n)}
function source(n,lane,x,z,extra={}){p.zoom=0;return p.play(n,{x,z,mode:'poi',ref:3,g:1,voiceLane:lane,...extra})}
function gain(s,z){p.zoom=z;s.place(true);return s.vol.gain.value}
const evidence=[];
for(const lane of ['script','hint','direct','ambient'])for(const deg of [0,45,90,135,180,-90]){
 const rad=deg*Math.PI/180,x=Math.sin(rad)*2,z=-Math.cos(rad)*2,s=source('v_npc',lane,x,z),v0=gain(s,0),f0=s.lp.frequency.value,send0=s.send.gain.value,pos0=[s.pan.positionX.value,s.pan.positionZ.value],v1=gain(s,1),ratio=v1/v0;
 const protectedLane=!baseline&&['script','hint'].includes(lane);
 const expect=protectedLane?1:.12+3.2*Math.exp(-Math.pow(rad/.32,2));
 assert.ok(Math.abs(expect-ratio)<1e-8);assert.equal(s.lp.frequency.value,f0);assert.equal(s.send.gain.value,send0);assert.deepEqual([s.pan.positionX.value,s.pan.positionZ.value],pos0);
 evidence.push({lane,angle:deg,zoomDb:+(20*Math.log10(ratio)).toFixed(2)});
}
let s=source('v_npc','direct',0,-2,{secret:true});assert.equal(gain(s,0),0);assert.ok(gain(s,1)>0.1);s=source('v_npc','direct',2,0,{secret:true});assert.ok(gain(s,1)<.000001);
s=source('v_ear','script',.5,-.12);assert.equal(gain(s,0),gain(s,1));
const near=source('v_npc','script',-1,0),far=source('v_npc','script',-14,0);assert.ok(gain(near,1)>2.1*gain(far,1));const dry=gain(near,1);near.occ=.7;assert.ok(gain(near,1)<.7*dry);
s=source('step0',null,2,0);assert.ok(Math.abs(gain(s,1)/gain(s,0)-.12)<.00001);
console.log(JSON.stringify({mode:baseline?'reproduced-old-behaviour':'protected dialogue',passed:true,evidence},null,2));
