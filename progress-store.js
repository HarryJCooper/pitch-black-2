// A game can revisit a chapter without changing the story behind Continue.
// The archive and preferences belong to the listener. Decisions and case
// notes belong to one journey, at the moment each chapter began.
'use strict';
PB.progress=(()=>{
  const prefix='pbnight.';
  const memory=new Map();
  const storyKey=key=>key.startsWith('epic.')||[
    'saved','freed','caseNotes','marketAid','marketRoute','marketService','arcadeBroadcast','slaterLead'
  ].includes(key);
  let temporary=null,entry=null,unavailable=false;
  function warn(){
    if(unavailable)return;
    unavailable=true;
    for(const el of document.querySelectorAll('[data-save-warning]'))el.hidden=false;
  }
  // A private window may throw even when asking for the storage object.
  // Keep subsequent reads and writes coherent for the life of this tab.
  function read(key,fallback){
    let raw=memory.get(key);
    if(raw===undefined){
      try{raw=localStorage.getItem(prefix+key);}catch{warn();return fallback;}
    }
    if(raw==null)return fallback;
    try{
      const value=JSON.parse(raw);
      if(Array.isArray(fallback)&&!Array.isArray(value))return fallback;
      return value??fallback;
    }catch{return fallback;}
  }
  function write(key,value){
    const raw=value===undefined?null:JSON.stringify(value);
    try{
      if(raw===null)localStorage.removeItem(prefix+key);
      else localStorage.setItem(prefix+key,raw);
      memory.delete(key);
    }catch{memory.set(key,raw);warn();}
  }
  function storyKeys(){
    const keys=new Set(memory.keys());
    try{
      for(const name of Object.keys(localStorage))if(name.startsWith(prefix))keys.add(name.slice(prefix.length));
    }catch{warn();}
    return [...keys].filter(storyKey);
  }
  function get(key,fallback){
    if(temporary&&storyKey(key))return temporary[key]??fallback;
    if(key==='tapes'){
      const found=read(key,[]);
      return [1,2,3].filter(n=>found.includes(n));
    }
    return read(key,fallback);
  }
  function set(key,value){
    if(temporary&&storyKey(key))temporary[key]=value;
    else write(key,value);
  }
  const blank=()=>({saved:true,freed:null,caseNotes:[],marketAid:false,marketRoute:null,
    marketService:false,arcadeBroadcast:false,slaterLead:false});
  const copy=object=>JSON.parse(JSON.stringify(object));
  function clean(values){
    const state=blank();
    for(const [key,value] of Object.entries(values||{}))if(storyKey(key))state[key]=value;
    if(typeof state.saved!=='boolean')state.saved=true;
    if(typeof state.freed!=='boolean')state.freed=null;
    if(!Array.isArray(state.caseNotes))state.caseNotes=[];
    return state;
  }
  function capture(){
    return clean(Object.fromEntries(storyKeys().map(key=>[key,read(key,null)])));
  }
  // Before per-chapter snapshots existed the only record was a flat set of
  // decisions. Keep evidence from *earlier* scenes in actual playing order.
  // Scene IDs are not chronological. Unrecognised decisions stay out.
  const legacyOwners=[
    [0,/^saved$/],[11,/^epic\.flood\./],[12,/^epic\.rail\./],
    [2,/^(market|epic\.market\.|epic\.notes)/],[3,/^(arcadeBroadcast|slaterLead|epic\.arcade\.)/],
    [13,/^epic\.listening\./],[4,/^epic\.lantern\./],[14,/^epic\.register/],
    [5,/^(freed|epic\.crypt\.)/],[15,/^epic\.(works|waterAllocation)/],
    [0,/^epic\.chapel/],[19,/^epic\.ward/],[7,/^epic\.vault\./],
    [17,/^epic\.(pressure|capsule$|tunnelsComplete)/],
    [18,/^epic\.(tower|finnExposed|capsuleDecoded)/],
    [10,/^epic\.(finnYardHold|charlieSharedLoad|escapeRoute)/]
  ];
  function legacy(scene,old=capture()){
    const prior=new Set(PB.epicOrder.slice(0,PB.epicOrder.indexOf(scene)));
    const values={};
    for(const [key,value] of Object.entries(old)){
      if(key==='caseNotes')values.caseNotes=value.filter(v=>v&&prior.has(v.scene));
      else if(prior.has(legacyOwners.find(([,rx])=>rx.test(key))?.[0]))values[key]=value;
    }
    return clean(values);
  }
  function valid(row){
    return row?.version===1&&PB.epicOrder.includes(row.scene)&&
      row.values&&typeof row.values==='object'&&!Array.isArray(row.values);
  }
  function at(){
    let current=read('checkpoint',null);
    // A game saved in a chapter that has left the story carries on at the one after it.
    const next=PB.epicMoved?.[current?.scene];
    if(next!==undefined&&current?.version===1&&current.values){current={...current,scene:next};write('checkpoint',current);write('at',next);write('visited',[...new Set([...read('visited',[]),next])]);}
    if(valid(current))return current.scene;
    if(current?.complete===true)return null;
    const old=read('at',0);
    return old!==0&&PB.epicOrder.includes(old)?old:null;
  }
  function restore(values,isolated){
    if(isolated){temporary=copy(values);return;}
    temporary=null;
    for(const key of storyKeys())if(!Object.hasOwn(values,key))write(key,undefined);
    for(const [key,value] of Object.entries(values))if(storyKey(key))write(key,value);
  }
  // Preserve a best-effort starting point for chapters reached in an
  // older build before a new campaign replaces the old flat decisions.
  let archived=false;
  function archiveLegacy(){
    if(archived)return;
    archived=true;
    const missing=read('visited',[]).filter(i=>PB.epicOrder.includes(i)&&!valid(read('replay.'+i,null)));
    if(!missing.length)return;
    const old=capture();
    for(const scene of missing)write('replay.'+scene,{version:1,scene,values:legacy(scene,old)});
  }
  function enter(scene,action='advance'){
    if(!PB.epicOrder.includes(scene))throw Error('Unknown chapter');
    archiveLegacy();
    const isolated=action==='practice'||action==='replay'||action==='replay-next'||(action==='restart'&&!!temporary);
    let values;
    if(action==='restart'&&entry?.scene===scene)values=entry.values;
    else if(action==='practice'||scene===0)values=blank();
    else if(action==='replay-next')values=clean(copy(temporary));
    else if(action==='continue'||action==='replay'){
      const current=read(action==='replay'?'replay.'+scene:'checkpoint',null);
      values=valid(current)&&current.scene===scene?clean(current.values):legacy(scene);
    }else values=capture();
    entry={version:1,scene,values};
    if(!isolated){
      // A single authoritative write covers both the chapter and its facts.
      // 'at' and the individual keys remain compatible with older builds.
      write('checkpoint',entry);
      write('at',scene);
      write('replay.'+scene,entry);
      write('visited',[...new Set([...read('visited',[]),scene])]);
      write('far',Math.max(scene,Number(read('far',0))||0));
    }
    if(action==='replay-next'&&!read('visited',[]).includes(scene)){
      write('replay.'+scene,entry);
      write('visited',[...read('visited',[]),scene]);
    }
    if(action!=='advance'||scene===0||temporary)restore(values,isolated);
    PB.caseNotes?.refresh();
    return {saved:values.saved,freed:values.freed};
  }
  function leave(complete=false){
    if(complete&&!temporary){
      write('checkpoint',{version:1,complete:true});
      write('at',0);
    }
    temporary=null;entry=null;
    PB.caseNotes?.refresh();
  }
  // The portable file contains just this campaign and its archive. Keep
  // headphone calibration, difficulty and other local preferences in place.
  const archiveKeys=['checkpoint','at','visited','far','discoveries','tapes','last','ends','stories','rings','combatV2Learned'];
  function fields(){
    return new Set([...archiveKeys,...PB.epicOrder.map(n=>'replay.'+n),...storyKeys()]);
  }
  function snapshot(){
    const result=Object.create(null);
    for(const k of [...fields()].sort()){
      const value=read(k,undefined);
      if(value!==undefined)result[k]=value;
    }
    return result;
  }
  // Only a validated, explicitly confirmed snapshot reaches this method.
  // The title is idle during this synchronous write. Keep the previous
  // bytes until every field has succeeded, including the checkpoint.
  function replace(values,expected){
    if(temporary||PB.state.scene>=0||JSON.stringify(snapshot())!==expected)return 'changed';
    if(unavailable)return 'unavailable';
    const keys=fields(),changes=[];
    for(const k of Object.keys(values)){
      if(!storyKey(k)&&!keys.has(k))return 'invalid';
      keys.add(k);
    }
    try{
      for(const k of keys){
        const name=prefix+k,was=localStorage.getItem(name);
        const next=Object.hasOwn(values,k)?JSON.stringify(values[k]):null;
        if(was!==next)changes.push({name,was,next});
      }
      // Write shrinking entries first to minimise peak storage. In
      // reverse order a rollback always frees the new space first.
      const size=({name,was,next})=>((next?.length||0)-(was?.length||0))+(next===null?-name.length:was===null?name.length:0);
      changes.sort((a,b)=>size(a)-size(b));
      const done=[];
      function put(name,value){
        if(value===null)localStorage.removeItem(name);
        else localStorage.setItem(name,value);
      }
      try{
        for(const item of changes){put(item.name,item.next);done.push(item);}
      }catch{
        for(const {name,was} of done.reverse())put(name,was);
        return 'unavailable';
      }
    }catch{return 'storage';}
    archived=false;entry=null;PB.caseNotes?.refresh();
    return 'ok';
  }
  return {get,set,at,enter,leave,snapshot,replace};
})();
