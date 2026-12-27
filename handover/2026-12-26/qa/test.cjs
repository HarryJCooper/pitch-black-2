'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),BASE='/tmp/pb2-night-pass6-runtime';
const src=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
async function ranges(){
  const env={PB:{},document:{addEventListener(){}},addEventListener(){},fetch:null,AbortController};
  vm.createContext(env);vm.runInContext(fs.readFileSync(BASE+'/data.js','utf8'),env);
  vm.runInContext(src('case-notes.js').replace(' return {record,reset,',' return {readLocalClip,record,reset,'),env);
  const read=env.PB.caseNotes.readLocalClip;
  const idx=env.PB.index;const topics=vm.runInContext(src('case-notes.js').match(/const TOPICS=(\{[\s\S]*?\n \});/)[1].replace(/^/,'(')+')',env);
  const rows=Object.keys(topics).map(n=>['v_'+n,idx['v_'+n]]);
  const unique=[...new Set(rows.map(r=>r[1][0]))];let full=0,actual=0,n=0,mode='native',file,expected='';
  env.fetch=async(url,opt)=>{
    assert.equal(url,expected);assert.ok(opt.signal instanceof AbortSignal);
    const [_,start,end]=opt.headers.Range.match(/^bytes=(\d+)-(\d+)$/);const a=+start,b=+end;
    const buffer=file.subarray(mode==='fallback'?0:a,mode==='fallback'?file.length:b+1-(mode==='short'?1:0));
    const header=mode==='no-header'?null:mode==='bad-header'?'bytes 1-2/1000':'bytes '+a+'-'+b+'/'+file.length;
    return {ok:mode!=='error',status:mode==='fallback'?200:mode==='error'?404:206,headers:{get:()=>header},arrayBuffer:async()=>{return buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length)}};
  };
  let previous=-1;
  for(const [n,id] of rows.sort((a,b)=>a[1][0]-b[1][0])){
    const [i,offset,size]=id;expected='audio/scene'+(i+1)+'.flac';
    if(previous!==i){file=fs.readFileSync(BASE+'/'+expected);previous=i;}
    mode='native';const data=await read(id,new AbortController().signal);
    assert.ok(Buffer.from(data).equals(file.subarray(offset,offset+size)));
    assert.equal(Buffer.from(data).toString('ascii',0,4),'fLaC');
    full+=file.length;actual+=data.byteLength;
  }
  const id=rows.at(-1)[1];
  for(mode of ['fallback','no-header']){
     const exact=await read(id,new AbortController().signal);assert.ok(Buffer.from(exact).equals(file.subarray(id[1],id[1]+id[2])));
  }
  for(mode of ['short','bad-header','error'])await assert.rejects(read(id,new AbortController().signal));
  for(const invalid of [[-1,0,4],[1,-1,2],[1,0,0]])await assert.rejects(read(invalid,new AbortController().signal));
  return {notes:rows.length,packs:unique.length,baselineBytes:full,rangedBytes:actual,avoidedPercent:+(100*(1-actual/full)).toFixed(2),fallback200:true,malformed206Rejected:true};
}
function trajectory(source){
  let now=0,reads=0,writes=0,callback;const nodes=[];
  class Param{
    constructor(v=0){this.initial=v;this.at=0;this.target=v;this.tc=.1;}
    get value(){return this.target+(this.initial-this.target)*Math.exp(-(now-this.at)/this.tc);}
    set value(v){this.initial=this.target=v;this.at=now;}
    setTargetAtTime(v,t,tc){assert.equal(t,now);this.initial=this.value;this.at=t;this.target=v;this.tc=tc;writes++;}
  }
  class Node{
    constructor(){this.gain=new Param(1);this.frequency=new Param(350);this.threshold=new Param();this.ratio=new Param();this.attack=new Param();this.release=new Param();nodes.push(this);}
    connect(){}
  }
  class Audio{
    constructor(){this.state='running';this.destination=new Node();}
    get currentTime(){return now;}
    createGain(){return new Node();}
    createDynamicsCompressor(){return new Node();}
    createWaveShaper(){return new Node();}
    createBiquadFilter(){return new Node();}
    resume(){return Promise.resolve();}
  }
  const e={window:{AudioContext:Audio},Math,Date,console,navigator:{userAgent:'Offline unit test'},performance:{now:()=>now*1000},requestAnimationFrame:fn=>{callback=fn},setTimeout,clearTimeout,PBHRTF:{selected:'native'}};vm.createContext(e);
  vm.runInContext(source+';globalThis.testPB=PB;',e);const p=e.testPB;p.start();
  const a=new Float64Array(3600*5);let min=1e99;
  for(let frame=0;frame<3600;frame++){
    now=(frame+1)/60;
    if(frame===700||frame===1720)p.prepareSpeech(1.4);
    if(frame===900)p.zoomOn=true;if(frame===1600)p.zoomOn=false;
    if(frame===1800)p.setLevels({clarity:.7,ambience:.4});
    if(frame===1900)p.duck(.35,1.5);
    callback();
    const m=p.mixSnapshot();
    for(const [j,v] of [m.worldSpeechGain,m.ambientWetGain,m.scoreVoiceGain,nodes[6].frequency.value,m.voiceFocus].entries())a[frame*5+j]=v;
  }
  return {writes,a};
}
(async()=>{
 const r=await ranges(),old=trajectory(fs.readFileSync(BASE+'/engine.js','utf8')),fresh=trajectory(src('engine.js'));let worst=0;for(let i=0;i<old.a.length;i++)worst=Math.max(worst,Math.abs(old.a[i]-fresh.a[i]));
 assert.ok(worst<1e-9,'max analog difference '+worst);assert.ok(fresh.writes<old.writes*.4,'unnecessary automation');
 console.log(JSON.stringify({range:r,mixer:{seconds:60,frames:3600,baselineCalls:old.writes,optimizedCalls:fresh.writes,avoidedPercent:+(100*(1-fresh.writes/old.writes)).toFixed(2),maxComparedDifference:worst,synthetic:true}},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
