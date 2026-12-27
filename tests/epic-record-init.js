// Playtest-only capture of the actual final stereo output of the audio engine,
// post master/limiter. No gameplay changes or OS audio recording.
(() => {
 const ext = AudioNode.prototype.connect, resume = AudioContext.prototype.resume;
 let installed = null, capture = null;
 const code = `
 class StereoCapture extends AudioWorkletProcessor {
   constructor(){
    super(); this.seq=0; this.size=0; this.frames=0; this.buf=new Int16Array(sampleRate*2);
    this.port.onmessage=e=>{if(e.data==='finish'){this.flush();this.port.postMessage({done:true,frames:this.frames,rate:sampleRate,ch:2});this.stopped=true;}};
   }
   flush(){if(!this.size)return;const b=this.buf.slice(0,this.size);this.port.postMessage({seq:this.seq++,buf:b.buffer},[b.buffer]);this.size=0;}
   process(inputs){
     if(this.stopped)return true; const input=inputs[0]; if(!input||!input.length)return true;
     const l=input[0],r=input[1]||l;
     for(let i=0;i<l.length;i++){
       this.buf[this.size++]=Math.max(-32768,Math.min(32767,Math.round(l[i]*32767)));
       this.buf[this.size++]=Math.max(-32768,Math.min(32767,Math.round(r[i]*32767)));
       this.frames++; if(this.size===this.buf.length)this.flush();
     } return true;
   }
 }
 registerProcessor('capture-stereo',StereoCapture);
 `;
 function install(ctx,final){
   capture={ctx,final,chain:Promise.resolve(),done:null};
   return (async()=>{
     const blob=new Blob([code],{type:'application/javascript'}),url=URL.createObjectURL(blob);
     try{await ctx.audioWorklet.addModule(url);}finally{URL.revokeObjectURL(url);}
     const node=new AudioWorkletNode(ctx,'capture-stereo',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
     const zero=ctx.createGain();zero.gain.value=0;ext.call(final,node);ext.call(node,zero);ext.call(zero,ctx.destination);
     capture.node=node;capture.zero=zero;
     const done=new Promise(ok=>capture.resolve=ok);capture.done=done;
     node.port.onmessage=e=>{
       const {seq,buf,done,frames,rate,ch}=e.data;
       if(done){capture.chain.then(()=>capture.resolve({frames,rate,ch}));return;}
       if(buf){const bytes=new Uint8Array(buf);let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
         const b64=btoa(s);capture.chain=capture.chain.then(()=>window.qaAudioChunk(seq,b64));}
     };
     capture.node=node;
   })();
 }
 AudioNode.prototype.connect=function(dest,...args){
   const actual=ext.call(this,dest,...args);
   if(!installed && dest instanceof AudioDestinationNode && this instanceof WaveShaperNode){
     installed=install(this.context,this);
   }
   return actual;
 };
 AudioContext.prototype.resume=function(...args){return (installed||Promise.resolve()).then(()=>resume.apply(this,args));};
 window.qaFinishAudio=async()=>{await installed;if(!capture?.node)throw Error('No stereo capture');capture.node.port.postMessage('finish');return capture.done;};
})();
