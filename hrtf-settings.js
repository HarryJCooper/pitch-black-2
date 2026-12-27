'use strict';
(()=>{const el=document.getElementById('hrtf-profile'), status=document.getElementById('hrtf-status');let changing=0;const KEY='pbcommercial.profile';
  el.addEventListener('change',async()=>{const id=el.value, rev=++changing;el.disabled=true;status.textContent='Loading '+PBHRTF.info[id]+'…';
    try{if(id!=='native'){await Promise.all([PBHRTF.load(id,48000),PBHRTF.load(id,44100)])}if(rev!==changing)return;await PBHRTF.select(id,PB.ctx?.sampleRate||48000);try{localStorage.setItem(KEY,id)}catch(e){}status.textContent=PBHRTF.info[id]+' selected.';}
    catch(e){await PBHRTF.select('native');el.value='native';status.textContent='That one could not be loaded, so standard 3D sound is back on.';console.error(e)}finally{el.disabled=false}
  });
  try{const saved=localStorage.getItem(KEY);if(saved==='D1'||saved==='D2'){el.value=saved;el.dispatchEvent(new Event('change'))}}catch(e){}
})();
