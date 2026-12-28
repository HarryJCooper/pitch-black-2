/* A portable local copy of Episode Two. Only validated game data crosses
   origins. The file cannot select a URL, a storage key, a volume or a voice. */
'use strict';
(()=>{
  const $=id=>document.getElementById(id),game='pitch-black-episode-2',limit=2*1024*1024;
  if(location.protocol==='pitchblack:'||typeof File==='undefined'||!File.prototype.text||
     !('download' in document.createElement('a'))||!$('move-confirm')?.showModal)return;
  const store=PB.progress,order=PB.epicOrder;
  const check=ok=>{if(!ok)throw Error('Invalid journey');};
  const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
    keys.length===Object.keys(x).length&&keys.every(k=>Object.hasOwn(x,k));
  const text=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
  const line=id=>text(id,90)&&Object.hasOwn(PB.lines,id)&&Object.hasOwn(PB.index,'v_'+id);
  const bool=v=>typeof v==='boolean';
  const scene=n=>order.includes(n);
  const list=(a,n,f)=>Array.isArray(a)&&a.length<=n&&a.every(f);
  const unique=(a,pool)=>list(a,pool.length,k=>pool.includes(k))&&new Set(a).size===a.length;
  const enumOf=(...options)=>value=>options.includes(value);
  const facts=new Map([
    ['saved',bool],['freed',enumOf(null,true,false)],['marketAid',bool],['marketService',bool],
    ['marketRoute',enumOf(null,'seller','courier','fountain')],['arcadeBroadcast',bool],['slaterLead',bool],
    ['epic.waterAllocation',enumOf(null,'shared','lower')],['epic.chapelPrivate',enumOf(null,true,false)],
    ['epic.chapelKnockMs',v=>v===null||Number.isInteger(v)&&v>=185&&v<=840],
    ['epic.wardRecord',enumOf('keep','destroy')],['epic.wardExit',enumOf('fight','stealth','flee')],
    ['epic.notes',v=>unique(v,[2,3,7,15,19])],
    ['epic.capsule',enumOf('left','carried')],['epic.escapeRoute',enumOf('hand','run')],
    ['caseNotes',v=>list(v,120,x=>exact(x,['logical','line','scene','text'])&&line(x.logical)&&line(x.line)&&
      scene(x.scene)&&typeof x.text==='string'&&x.text.length<=2300)]
  ]);
  for(const group of [
    'flood.docket flood.rescue flood.inspectionCall flood.relief flood.workerStory',
    'rail.delivery rail.lanternToken rail.footway rail.parcel rail.serviceWire',
    'market.archive market.memorial market.post market.tracedDate market.worksKey arcade.latchHeard',
    'listening.bench listening.dispatch listening.womanEscaped listening.givePass listening.usedWire',
    'lantern.serviceUsed registerDuplicate registerRubbing crypt.drainOpened crypt.names crypt.shortcutUsed',
    'worksBypass chapelLessonClue wardBypass wardCorrectionRelay wardDone wardOptional2 wardOptional4 wardTrace wardWitness',
    'vault.register vault.stopRing vault.testament pressureSpareBolt pressureWalkwayUsed tunnelsComplete',
    'towerClamp towerComplete towerReturnKnown towerWindFlag finnExposed capsuleDecoded charlieSharedLoad finnYardHold'
  ])for(const key of group.split(' '))facts.set('epic.'+key,bool);
  function validFields(row,rules){
    return row&&typeof row==='object'&&!Array.isArray(row)&&
      Object.entries(row).every(([k,v])=>rules.has(k)&&rules.get(k)(v));
  }
  const snapshot=row=>exact(row,['version','scene','values'])&&row.version===1&&scene(row.scene)&&
    bool(row.values?.saved)&&validFields(row.values,facts);
  const rules=new Map([...facts,
    ['checkpoint',v=>snapshot(v)||(exact(v,['version','complete'])&&v.version===1&&v.complete===true)],
    ['visited',v=>unique(v,order)],['at',scene],['far',scene],
    ['discoveries',v=>list(v,128,x=>exact(x,['id','title','line'])&&text(x.id,90)&&
      /^[\w-]+$/.test(x.id)&&text(x.title,150)&&line(x.line))&&new Set(v.map(x=>x.id)).size===v.length],
    ['ends',v=>unique(v,['hand','run'])],['tapes',v=>unique(v,[1,2,3])],['last',bool],
    ['stories',v=>unique(v,['seller','archive','memorial','listening-post'])],
    ['rings',n=>Number.isSafeInteger(n)&&n>=0&&n<=999999],['combatV2Learned',bool]
  ]);
  for(const n of order)rules.set('replay.'+n,row=>snapshot(row)&&row.scene===n);
  function hasJourney(data){
    return !!(data.checkpoint||data.at||data.visited?.length||data.discoveries?.length||data.ends?.length||data.tapes?.length);
  }
  function verify(file){
    check(exact(file,['game','version','journey'])&&file.game===game&&file.version===1);
    const data=file.journey;
    check(validFields(data,rules)&&hasJourney(data));
    if(data.last)check(data.tapes?.length===3);
    if(data.checkpoint){
      const n=data.checkpoint.complete?0:data.checkpoint.scene;
      check(data.at===n);
      if(n)check(data.visited?.includes(n));
    }
    return data;
  }
  function summary(data){
    const n=data.checkpoint?.scene??data.at??0;
    const part=data.checkpoint?.complete?'Finished':PB.scenes[n]?.name||'Opening';
    const count=data.discoveries?.length||0,tapes=data.tapes?.length||0;
    return part+' · '+count+(count===1?' discovery':' discoveries')+' · '+tapes+(tapes===1?' tape':' tapes');
  }
  const panel=$('move-save'),status=$('save-status'),dialog=$('move-confirm'),picker=$('save-file');
  let request=0,pending=null;
  panel.hidden=false;
  const show=t=>{status.textContent=t;};
  const idle=()=>PB.state.scene<0&&!document.hidden;
  $('save-download').onclick=()=>{
    if(!idle())return;
    try{
      const journey=store.snapshot();
      if(!hasJourney(journey))return show('Play a chapter first to create a save.');
      const file={game,version:1,journey};
      verify(file);
      const blob=new Blob([JSON.stringify(file)],{type:'application/json'});
      check(blob.size<=limit);
      const a=document.createElement('a');
      a.download='Pitch-Black-2-'+new Date().toISOString().slice(0,10)+'.json';
      a.href=URL.createObjectURL(blob);a.hidden=true;document.body.append(a);
      a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      show('Backup prepared. '+summary(journey));
    }catch{show('Could not make a backup. Your progress is unchanged.');}
  };
  $('save-load').onclick=()=>{if(idle()){++request;picker.value='';picker.click();}};
  picker.onchange=async()=>{
    const file=picker.files?.[0],id=++request;
    if(!file||!idle())return;
    show('Reading backup…');
    try{
      check(file.size>0&&file.size<=limit);
      const data=verify(JSON.parse(await file.text()));
      if(id!==request||!idle()||!panel.open){show('');return;}
      const previous=store.snapshot();
      pending={data,expected:JSON.stringify(previous)};
      $('move-file').textContent='Backup · '+summary(data);
      $('move-existing').textContent=hasJourney(previous)?
        'This will replace the journey on this browser, including its discoveries and endings. Current journey · '+summary(previous):
        'This will load the saved journey on this browser. Your settings stay the same.';
      $('move-accept').textContent=hasJourney(previous)?'Replace saved progress':'Load saved progress';
      show('');dialog.showModal();$('move-cancel').focus();
    }catch{pending=null;show('This file is not a valid Episode Two backup. Your progress is unchanged.');}
  };
  dialog.addEventListener('close',()=>{pending=null;});
  $('move-cancel').onclick=()=>dialog.close();
  $('move-accept').onclick=()=>{
    if(!pending||!idle()||!dialog.open)return;
    const {data,expected}=pending;pending=null;dialog.close();
    const result=store.replace(data,expected);
    if(result==='changed')return show('Your journey changed. Preview the file again before replacing it.');
    if(result==='storage')return show('The browser blocked access to storage. Check your save before trying again.');
    if(result!=='ok')return show('The browser could not save this backup. Your progress is unchanged.');
    PB.beginTitleMedia();
    PB.restoreJourney();
    show('Journey loaded. '+summary(data));
    $('save-load').focus({preventScroll:true});
  };
})();
