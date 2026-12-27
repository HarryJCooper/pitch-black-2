/* Test production renderer's real bank selection & crossfade scheduling, not audible localization. */
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const root=process.argv[2]||'.',base=process.env.PB_ASSET_ROOT||(fs.existsSync(path.join(root,'hrtf/manifest.json'))?root:'/tmp/pb2-night-pass6-runtime'),baseline=process.argv[3]==='baseline';
class P{constructor(){this.value=1}setTargetAtTime(v){this.value=v}cancelScheduledValues(){}setValueAtTime(v){this.value=v}linearRampToValueAtTime(v){this.value=v}}
class N{constructor(){for(const v of 'gain threshold ratio attack release frequency Q playbackRate'.split(' '))this[v]=new P()}connect(n){return n}disconnect(){}start(){}stop(){}}
class AC{constructor(){this.state='running';this.sampleRate=48000;this.currentTime=1;this.destination=new N()}createBuffer(ch,n,sr){const c=Array.from({length:ch},()=>new Float32Array(n));return {length:n,numberOfChannels:ch,getChannelData:i=>c[i]}}}
for(const n of ['createDynamicsCompressor','createGain','createWaveShaper','createBiquadFilter','createConvolver','createBufferSource'])AC.prototype[n]=()=>new N();
const g={window:{AudioContext:AC},navigator:{userAgent:'deterministic'},performance:{now:()=>0},console,requestAnimationFrame(){},fetch:async f=>{const d=fs.readFileSync(path.join(base,f));return {ok:true,json:async()=>JSON.parse(d),arrayBuffer:async()=>d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength)}}};vm.createContext(g);
vm.runInContext(fs.readFileSync(path.join(root,'hrtf-renderer.js'),'utf8'),g);vm.runInContext(fs.readFileSync(path.join(root,'engine.js'),'utf8').replace('Object.assign(PB, { start,',"PB.fixture=(n)=>buf[n]={duration:1,length:48000};Object.assign(PB, { start,"),g);
const p=vm.runInContext('PB',g),h=vm.runInContext('PBHRTF',g);
(async()=>{await p.start();p.lines={};p.index={step0:[0,0,1]};p.loops={};p.fixture('step0');
const rows=[];for(const bank of ['D1','D2']){
await h.select(bank,48000);
for(const side of [-1,1]){
 const dx=side*2,src=p.play('step0',{x:0,z:-2,mode:'poi'}),init=p.ctx.currentTime;
 p.ctx.currentTime=init+.05;src.x=side*.5;src.place();
 p.ctx.currentTime=init+.079;src.x=dx;src.z=0;const before=h.metrics();src.place();const def=h.metrics().deferred-before.deferred;assert.equal(def,1);
 const interim=src.pan.last;const expected=h.index(dx,0,-.001);assert.notEqual(interim,expected);
 for(let j=0;j<16;j++){p.ctx.currentTime=init+.113+j*.034;src.place();}
 const settled=src.pan.last;assert.equal(settled,baseline?interim:expected);rows.push({bank,side,def,interim,expected,settled});src.stop(.05);
}
}
console.log(JSON.stringify({baseline,rows,metric:h.metrics()},null,2));})().catch(e=>{console.error(e);process.exitCode=1});
