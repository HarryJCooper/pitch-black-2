'use strict';
(()=>{const el=document.getElementById('hrtf-profile'), status=document.getElementById('hrtf-status');let changing=0;const KEY='pbcommercial.profile';
  /* Our own 3D sound can be heard through a real person's ears, the one it starts with, or through the studio head it had before. */
  const OLD='pb3d:0',FIT='pb3d.fit',fit=()=>{try{const f=JSON.parse(localStorage.getItem(FIT));return Array.isArray(f)?f:[0,0]}catch(e){return [0,0]}};
  const wear=head=>{const f=fit();f[2]=head;try{localStorage.setItem(FIT,JSON.stringify(f))}catch(e){}if(PB.ctx&&PB3D.ready(PB.ctx))return PB3D.fit(PB.ctx,{profile:head})};
  let begun=false;addEventListener('DOMContentLoaded',()=>{const own=[...el.options].find(o=>o.value==='pb3d');if(!own)return;own.text='Our own 3D sound, a real person’s ears (new)';el.add(new Option('Our own 3D sound, studio head (as before)',OLD));if(el.value==='pb3d'&&fit()[2]===0)el.value=OLD;begun=true;});
  el.addEventListener('change',async()=>{const pick=el.value,label=el.selectedOptions[0].text,id=pick===OLD?'pb3d':pick, rev=++changing;if(begun&&id==='pb3d')wear(pick===OLD?0:8);el.disabled=true;status.textContent='Loading '+label+'…';
    try{if(id!=='native'){await Promise.all([PBHRTF.load(id,48000),PBHRTF.load(id,44100)])}if(rev!==changing)return;await PBHRTF.select(id,PB.ctx?.sampleRate||48000);try{localStorage.setItem(KEY,id)}catch(e){}status.textContent=(pick===OLD||pick==='pb3d'&&begun?label:PBHRTF.info[id])+' selected.';}
    catch(e){await PBHRTF.select('native');el.value='native';status.textContent='That one could not be loaded, so standard 3D sound is back on.';console.error(e)}finally{el.disabled=false}
  });
  try{const saved=localStorage.getItem(KEY);if(saved==='D1'||saved==='D2'){el.value=saved;el.dispatchEvent(new Event('change'))}}catch(e){}
})();
