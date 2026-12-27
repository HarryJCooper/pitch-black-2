/* Optional local libflacjs 5.6.0 native-FLAC fallback. See vendor notices. */
'use strict';
const PBFLAC=(()=>{
 let ready;
 function load(){return ready ||= new Promise((resolve,reject)=>{window.FLAC_SCRIPT_LOCATION=new URL('vendor/',document.baseURI).href;const el=document.createElement('script');el.src='vendor/libflac.min.wasm.js';const timer=setTimeout(()=>reject(Error('FLAC fallback initialization timed out')),20000);el.onerror=()=>{clearTimeout(timer);reject(Error('FLAC fallback failed to load'))};el.onload=()=>{const f=window.Flac;if(!f){clearTimeout(timer);reject(Error('FLAC fallback unavailable'));return}const done=()=>{clearTimeout(timer);resolve(f)};if(f.isReady())done();else f.onready=done};document.head.append(el)}).catch(e=>{ready=null;throw e})}
 async function decode(ctx,input){const f=await load(),bytes=new Uint8Array(input),id=f.create_libflac_decoder(false);if(!id)throw Error('Could not create FLAC decoder');let off=0,meta,err=null,blocks=[],frames=0;try{
  const status=f.init_decoder_stream(id,size=>{const end=Math.min(bytes.length,off+size),b=bytes.subarray(off,end);off=end;return {buffer:b,readDataLength:b.length,error:false}},(arr,header)=>{blocks.push(arr.map(a=>new Uint8Array(a)));frames+=header.blocksize},(e,msg)=>{err=Error('FLAC error '+msg)},m=>{if(m.sampleRate)meta=m});
  if(status!==0)throw Error('FLAC initialization status '+status);if(!f.FLAC__stream_decoder_process_until_end_of_stream(id)||err)throw err||Error('FLAC decode failed');if(!f.FLAC__stream_decoder_finish(id))throw Error('FLAC finish failed');if(!meta||meta.bitsPerSample!==16||meta.total_samples!==frames)throw Error('FLAC metadata/frame mismatch: '+JSON.stringify(meta)+' '+frames);const b=ctx.createBuffer(meta.channels,frames,meta.sampleRate);let pos=0;
  for(const block of blocks){const n=block[0].length/2;for(let c=0;c<meta.channels;c++){const d=new DataView(block[c].buffer,block[c].byteOffset,block[c].byteLength),a=b.getChannelData(c);for(let j=0;j<n;j++)a[pos+j]=d.getInt16(j*2,true)/32768}pos+=n}if(pos!==frames)throw Error('FLAC sample length mismatch');return b;
 }finally{f.FLAC__stream_decoder_delete(id)}}
 return {load,decode};
})();
