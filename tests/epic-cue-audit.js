/* Real browser state-to-cue truth observations, sampled alongside the input
   driver. Does not inject a sound, edit game state, or claim human recognition.
   Existing criticalSamples metric remains comparable across older receipts. */
'use strict';
(()=>{
 const qa=window.pbCueAudit={flood:{samples:0,missing:[]},lantern:{pealEnds:0,latchMissing:[],lags:[]},ward:{recordEvents:0,duplicates:[]},tower:{warnings:0,gustStarts:0,lags:[],missing:[]},onsets:{count:0,semanticOverlap:[]}};
 let previous={},latchAt=-Infinity,flagAt=-Infinity,flagSide=0,wardKey='';
 function push(a,v,max=200){if(a.length<max)a.push(v);}
 window.pbCueAuditSample=({G,src,fresh,t,PB})=>{
   const w=G.world,m=G.mode,scene=G.scene;
   if(previous.scene!==scene){previous={scene};latchAt=flagAt=-Infinity;flagSide=0;wardKey='';}
   for(const s of fresh){
     if(scene===4&&m==='nave'&&s.n==='ns3_screen_latch')latchAt=t;
     if(m==='epc-span'&&s.n==='ns3_flag_snap'){flagAt=t;flagSide=Math.sign(s.x);qa.tower.warnings++;}
   }
   if(PB.index.ns5_water_steady&&m==='epA-valve'&&w?.phase==='valve'&&Array.isArray(w.valves)){
     for(const v of w.valves)if(!v.settled){qa.flood.samples++;if(!src.some(s=>s.n==='ns5_water_steady'&&!s.stopping&&s.loop&&Math.abs(s.x-(v.side-1)*3)<.1))push(qa.flood.missing,{t,bank:w.bank,side:v.side,pressure:v.pressure});}
   }
   if(PB.index.v_n5m_lantern_help&&scene===4&&m==='nave'&&w){
     if(previous.mode===m&&previous.ringing===true&&w.ringing===false){qa.lantern.pealEnds++;const dt=t-latchAt;if(dt>=0&&dt<.6)push(qa.lantern.lags,dt);else push(qa.lantern.latchMissing,{t,peal:w.peals,last:latchAt});}
     previous.ringing=!!w.ringing;
   }else previous.ringing=null;
   if(w?.part==='d'&&w.phase==='play-record'&&Array.isArray(w.record?.played)){
     const key=w.stage+':'+w.record.played.join('|');
     if(w.record.played.length&&key!==wardKey){wardKey=key;qa.ward.recordEvents++;
       const n=w.record.played.at(-1),dupes=src.filter(s=>s.n===n&&s.loop&&!s.stopping&&s.g>.001);
       if(dupes.length)push(qa.ward.duplicates,{t,stage:w.stage,n,dupes:dupes.map(s=>({x:s.x,z:s.z,g:s.g}))});
     }
   }else wardKey='';
   if(m==='epc-span'&&w?.windFlag){
     if(previous.mode===m&&previous.index===w.index&&previous.windOn===false&&w.windOn===true){qa.tower.gustStarts++;const dt=t-flagAt;const v={t,index:w.index,seconds:dt,side:flagSide,windSide:w.windSide};if(dt>=.25&&dt<1.2&&flagSide===w.windSide)push(qa.tower.lags,v);else push(qa.tower.missing,v);}
     previous.windOn=!!w.windOn;previous.index=w.index;
   }else previous.windOn=null;
   // Onset competition is observational: a legitimate requested repeat
   // may be audible while its deadline is frozen; investigate in context.
   const cues=fresh.filter(s=>!s.stopping&&(
       m==='ride'&&s.n==='mega'||m==='pong'&&s.n==='ping'||
       m==='arena'&&['swoop','charge','grab','rattle'].includes(s.n)||
       m==='epA-rail'&&['ep_train_pass','ns4_train_roll','ep_cross_signal'].includes(s.n)||
       scene===4&&m==='nave'&&(/^bell[012]$/.test(s.n)||s.n==='ns3_screen_latch')||
       m==='epc-span'&&s.n==='ns3_flag_snap'));
   if(cues.length){qa.onsets.count+=cues.length;const voices=src.filter(s=>s.n.startsWith('v_')&&!s.stopping&&!s.dead&&s.voiceLane!=='ambient');if(voices.length)push(qa.onsets.semanticOverlap,{t,scene,mode:m,cues:cues.map(s=>s.n),voices:voices.map(s=>s.n),repeating:!!w?.repeating});}
   previous.mode=m;previous.scene=scene;
 };
})();
