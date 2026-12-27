'use strict';const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const staged=fs.readFileSync(__dirname+'/pressure/engine.js','utf8');
const queue={};let fetches=0,decodeCalls=0,decoded;
const files=[Buffer.from([1,2,3,4]),Buffer.from([5,6,7,8]),Buffer.from([9,10,11,12])];
const ac={decodeAudioData:(a,yes)=>{decodeCalls++;const bytes=[...new Uint8Array(a)];assert.deepEqual(bytes,[5,6]);decoded=()=>yes({length:2,numberOfChannels:1});}};
const sandbox={window:{AudioContext:class{}},navigator:{userAgent:'test'},performance:{now:()=>0},requestAnimationFrame(){},setTimeout,clearTimeout,PBHRTF:{selected:'native'},fetch:async name=>{fetches++;let i=+name.match(/(\d+)\.flac$/)[1]-1;const data=files[i];if(i===2)await new Promise(r=>queue[i]=r);return {ok:true,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}};vm.createContext(sandbox);
vm.runInContext(staged.replace('let ctx, master','let ctx=globalThis.fixtureAC, master')+';globalThis.game=PB',Object.assign(sandbox,{fixtureAC:ac}));const p=sandbox.game;p.index={a:[0,0,2],b:[1,0,2],c:[2,0,2]};p.variations={};
(async()=>{
 await p.fetchAll(['a']);
 const decoding=p.need(['b']);while(!decoded)await new Promise(setImmediate);
 const pending=p.fetchAll(['c']);while(!queue[2])await new Promise(setImmediate);
 const b=p.memorySnapshot();assert.equal(b.packBytes,8);assert.equal(b.rawBytes,4);
 const freed=p.trimIdleCompressed();assert.equal(freed,10);const m=p.memorySnapshot();assert.equal(m.rawBytes,2,'active decode slice pinned');assert.equal(m.packCount,1,'pending request kept');assert.equal(m.packBytes,0);
 assert.equal(p.trimIdleCompressed(),0);decoded();await decoding;assert.equal(p.memorySnapshot().decodedBytes,8);
 queue[2]();await pending;assert.equal(p.memorySnapshot().rawBytes,2);assert.equal(p.trimIdleCompressed(),6);assert.equal(p.memorySnapshot().decodedBytes,8,'live decoded sample kept');
 await p.need(['b']);assert.equal(decodeCalls,1,'already decoded clip still ready');await p.fetchAll(['a']);assert.equal(fetches,4,'evicted optional slice can be recovered');
 console.log(JSON.stringify({pinnedWhileDecoding:true,pendingFetchRetained:true,liveDecodedSamplePreserved:true,idempotent:true,evictedSliceCanRefetch:true,fixture:'actual engine; synthetic bytes/decoder; no hardware memory-pressure event'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
