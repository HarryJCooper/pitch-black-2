/* Pitch Black, episode two: the scenes. */
'use strict';
{
const { need, play, silence, wait, until, me, rel, clamp, rnd, pick, ticks, now } = PB;
const $ = i => document.getElementById(i), L = PB.lines;
// Overnight story is a new campaign. Copy only accessibility/preferences from
// the earlier native app; preserve all original progress and trophies in its namespace.
try{if(!localStorage.getItem('pbnight.migrated')){for(const k of ['diff','caps','master','ambience','music','guide'])for(const prefix of ['pbdirector.','pbopening.','pbcommercial.']){const v=localStorage.getItem(prefix+k);if(v!==null&&localStorage.getItem('pbnight.'+k)===null)localStorage.setItem('pbnight.'+k,v);}localStorage.setItem('pbnight.migrated','1');}}catch(e){}
const store=PB.progress;
const S = PB.state = { saved: store.get('saved', true), scene: -1, diff: store.get('diff', 1), aid: null, mode: 'none', wantCaps: store.get('caps', true), get caps() { return this.wantCaps || globalThis.ST?.on === true; }, falls: 0, freed: store.get('freed', null) };

// how forgiving the timing is: gentle, standard, sharp
const soft = () => [1.35, 1, .82][S.diff], pace = () => [1.18, 1, .9][S.diff];

// ------------------------------------------------------------------ input
const held = PB.held = {}; let presses = [], epoch = 0; const downKeys = new Map();
function clearInput(){
  epoch++;presses=[];downKeys.clear();sources.clear();latched.clear();
  for(const k in held)held[k]=false;
  for(const b of document.querySelectorAll('#pad button.on')){
    b.classList.remove('on');
    if(b.hasAttribute('aria-pressed')){b.setAttribute('aria-pressed','false');b.dataset.hold='Tap to start';}
  }
}
const EPIC_KEYS={};
const MODES = {
  none: [], skip: [['skip', 'Skip']],
  choice: [['L', 'Left'], ['R', 'Right']],
  listen: [['Z','Listen']],
  ride: [['L', 'Lean left'], ['R', 'Lean right']],
  walk: [['L', 'Turn left'], ['F', 'Walk'], ['R', 'Turn right'], ['Z', 'Hold to listen'],['I','Interact']],
  pong: [['L', 'Hit left'], ['R', 'Hit right']],
  nave: [['F', 'Hold to walk'],['L','Throw left'],['R','Throw right']],
  feet: [['L', 'Left foot'], ['R', 'Right foot']],
  dial: [['L', 'Turn left'], ['R', 'Turn right'], ['A', 'Press']],
  bells: [['L', 'Left'], ['M', 'Middle'], ['R', 'Right']],
  spar: [['L','Step left'],['F','Advance'],['R','Step right'],['B','Retreat'],['skip','Skip line']],
  arena: [['L','Step left'],['F','Advance'],['R','Step right'],['B','Retreat'],['G','Guard'],['A','Strike']],
};
function registerMode(name,defs,keys={}) { if(MODES[name])throw new Error('Duplicate control mode '+name); MODES[name]=defs.map(v=>[...v]);EPIC_KEYS[name]={...keys}; }
let lastSaid = null, lastSaidPos = null, lastPrompt=null, asked = null;
function mode(m, labels) {
  if (m === 'choice') { asked = lastSaid; caption(asked); } else if (asked) { const q = asked; asked = null; uncap(q); }
  clearInput(); S.mode = m; $('repeat').disabled = m === 'none' || m === 'skip'; $('survey').hidden=m!=='walk'||!Array.isArray(S.surveyLandmarks)||S.surveyLandmarks.length===0;
  const pad = $('pad'); const focusedPad = pad.contains(document.activeElement); pad.className = 'm-' + m + (m==='walk'&&(S.scene===2||S.scene>=11||!!S.world?.part)?' market-walk':'');
  // Revisit only recordings already encountered in this journey.
  const brothers=m==='choice'&&S.choiceKind==='brothers';
  const defs=brothers?[...MODES[m],...S.world.memories.map(row=>[row.key,row.label])]:MODES[m];
  if(brothers&&S.world.knockGap)defs.push(['Z','Knock twice']);
  pad.replaceChildren(...defs.filter(([k])=>k!=='I'||S.scene===2||S.scene>=11||!!S.world?.part||m!=='walk').map(([k, t], i) => { const b = document.createElement('button'); b.id = 'k' + k; b.className = 'k' + k; b.type = 'button'; b.textContent=b.dataset.label=labels?.[i]??t;describeKey(b,k);bind(b,k); return b; }));
  if(focusedPad) $('game').focus();
  PB.input.onMode?.(m);
}
// Momentary actions (choose, throw, strike) always act once. Sustained
// controls can optionally latch on touch or assistive activation. A real
// keyboard always follows physical key up/down, including two aliases.
const SUSTAINED={
  walk:'LFRZ',nave:'F',spar:'LFRB',arena:'LFRBG',dial:'LR','vault-ring':'LR',
  'ease-door':'F','doors':'LFR','road':'FB','epA-valve':'LMR','epA-rail':'F','epA-footway':'F','epA-tune':'Z','epA-arch':'F',
  'epb-pressure':'LR','epb-balance':'LR','epb-latch':'A','epb-bearing':'LRZ',
  'epc-hunt':'LFRB','epc-span':'LFR','epc-rail':'LFRB','epc-cross':'FB','epc-passage':'F','epe-pull':'F'
};
const sustained=k=>SUSTAINED[S.mode]?.includes(k)===true;
let toggleHolds=store.get('toggleHolds',false);
let linger=store.get('linger',false);
const latched=new Set(),sources=new Map();
function describeKey(button,k){
  const shortcuts=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter','g','Shift','e','t','r','q','c','w','a','s','d']
    .filter(key=>keyFor({key})===k);
  const primary=shortcuts[0];
  if(primary){
    button.dataset.key=({ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',' ':'Space'})[primary]||primary.toUpperCase();
    button.setAttribute('aria-keyshortcuts',shortcuts.map(s=>s===' '?'Space':s.length===1?s.toUpperCase():s).join(' '));
  }
  if(sustained(k)){
    const name=button.dataset.label;
    button.textContent=toggleHolds?name.replace(/^Hold (?:to )?/i,'').replace(/^./,c=>c.toUpperCase()):name;
    button.dataset.hold=toggleHolds?'Tap to start':'Hold';
    if(toggleHolds)button.setAttribute('aria-pressed',String(!!held[k]));
    else button.removeAttribute('aria-pressed');
    button.setAttribute('aria-description',toggleHolds?'Tap once to start, again to release.':'Hold to use. Release to stop.');
  }
}
function updateControls(){
  for(const b of $('pad').children)describeKey(b,b.id.slice(1));
}
function press(k,on,source) {
  if(on&&(S.scene<0||$('game').classList.contains('paused')||!$('k'+k)))return;
  if(on&&k==='I'&&surveyActive)cancelSurvey();
  if(on)sources.set(source,k);
  else if(sources.get(source)===k)sources.delete(source);
  const active=on||[...sources.values()].includes(k);
  if(active&&!held[k]){
    presses.push({k,t:now()});
    if(presses.length>32)presses.shift();
  }
  held[k]=active;if(on){idle.since=now();idle.told=0;}
  const b=$('k'+k);
  if(!b)return;
  b.classList.toggle('on',active);
  if(b.hasAttribute('aria-pressed')){
    b.setAttribute('aria-pressed',String(active));
    b.dataset.hold=active?'Tap to stop':'Tap to start';
  }
}
// A mechanical stop can release a touch latch. A keyboard hold on
// the same action still belongs to the player until its key comes up.
function releaseLatch(k){
  if(latched.delete(k))press(k,false,'tap:'+k);
}
function latch(k){
  const source='tap:'+k;
  if(latched.has(k))return releaseLatch(k);
  // The opposite direction releases first. Walk plus turn or guard plus
  // sidestep can be combined independently with a single finger.
  const groups=S.mode==='epA-valve'?['LMR']:S.mode==='walk'?['LR','FZ']:['LR','FB'];
  for(const other of latched){
    if(groups.some(group=>group.includes(k)&&group.includes(other))){
      releaseLatch(other);
    }
  }
  latched.add(k);press(k,true,source);
}
function bind(b,k){
  const pointers=new Map();
  b.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();
    const toggle=toggleHolds&&sustained(k);
    pointers.set(e.pointerId,{epoch,toggle});
    try{b.setPointerCapture(e.pointerId);}catch(e){}
    if(toggle)latch(k);else press(k,true,'pointer:'+e.pointerId);
  });
  const up=e=>{
    const record=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(!record||record.epoch!==epoch)return;
    if(!record.toggle)press(k,false,'pointer:'+e.pointerId);
    else if(e.type!=='pointerup')releaseLatch(k);
  };
  for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,up);
  b.addEventListener('click',e=>{
    // Pointerdown already acted. Native keyboard and accessibility
    // activation send click with no preceding physical pointer.
    if(e.detail!==0)return;
    if(toggleHolds&&sustained(k)){latch(k);return;}
    const id=epoch,source=Symbol(k);
    press(k,true,source);
    if(!sustained(k)){press(k,false,source);return;}
    const duration=S.mode==='epb-latch'?1700:['walk','dial','vault-ring','epb-bearing'].includes(S.mode)&&'LR'.includes(k)?165:1200;
    setTimeout(()=>{if(id===epoch)press(k,false,source);},duration);
  });
}
// What touch.js needs. A finger anywhere becomes the same presses as a button.
PB.input={
  press:(k,on,source)=>press(k,on,source),
  assist(k){
    if(sustained(k)){latch(k);return;}
    const id=Symbol(k);press(k,true,id);press(k,false,id);
  },
  toggleHolds(on){toggleHolds=on;updateControls();},
  level:k=>levels[k],
  pause:on=>pause(on),resume:()=>resumeGame(),repeat:()=>repeat(),survey:()=>survey()
};
const KEYS = { ArrowDown:'B', s:'B', ArrowLeft: 'L', a: 'L', ArrowRight: 'R', d: 'R', ArrowUp: 'F', w: 'F', e:'I' };
addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if(S.scene<0&&collectionAudio&&!e.repeat&&!$('start-over')?.open){
      e.preventDefault();stopCollection();return;
    }
    if(S.scene>=0&&!e.repeat){e.preventDefault();if($('game').classList.contains('paused'))resumeGame();else pause(true);}
    return;
  }
  if (S.scene < 0 || $('game').classList.contains('paused') || e.repeat) { if (S.scene >= 0 && /Arrow| /.test(e.key) && !$('game').classList.contains('paused')) e.preventDefault(); return; }
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if (e.key === 'h' || e.key === 'H') { e.preventDefault(); return repeat(); }
  if((e.key==='p'||e.key==='P')&&S.mode==='walk'&&Array.isArray(S.surveyLandmarks)){e.preventDefault();survey();return;}
  const focus = document.activeElement;
  if ((e.key === ' ' || e.key === 'Enter') && focus && focus.matches('button') && focus !== document.body) return;
  const k=keyFor(e),id=e.code||e.key;
  if(k&&$('k'+k)){
    e.preventDefault();
    if(focus?.matches('button'))$('game').focus({preventScroll:true});
    downKeys.set(id,k);press(k,true,'key:'+id);
  }
});
addEventListener('keyup', e => { const id = e.code || e.key, k = downKeys.get(id); downKeys.delete(id); if(k)press(k,false,'key:'+id); });
addEventListener('blur', clearInput);
function keyFor(e) {
  if(S.mode==='choice'&&S.choiceKind==='brothers'&&/^([qe])$/i.test(e.key))return e.key.toUpperCase();
  if(S.mode==='choice'&&S.choiceKind==='brothers'&&S.world?.knockGap&&(e.key===' '||e.key==='Enter'))return 'Z';
  const custom=EPIC_KEYS[S.mode];
  if(custom){
    const key=e.key===' '||(e.key==='Enter'&&!custom.Enter)?'space':e.key;
    const alias={a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'}[key.toLowerCase()];
    const found=custom[key]??custom[key.toLowerCase()]??(alias?custom[alias]:undefined);
    if(found!==undefined)return found;
  }
  if (e.key === ' ' || e.key === 'Enter') return { skip: 'skip', spar:'skip', listen:'Z', walk: 'Z', dial: 'A', arena: 'A', nave: 'F', bells: 'M' }[S.mode];
  if (S.mode === 'nave' && (e.key==='q'||e.key==='Q'))return 'L'; if(S.mode==='nave'&&(e.key==='e'||e.key==='E'))return 'R';
  if (S.mode === 'bells' && e.key === 'ArrowUp') return 'M';
  if(S.mode==='arena' && (e.key.toLowerCase()==='g'||e.key==='Shift'))return 'G';
  return KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
}
const take = ks => { const i = presses.findIndex(p => ks.includes(p.k)); return i < 0 ? null : presses.splice(i, 1)[0]; };
// A choice waits as long as it needs to, but never in dead air: your own pulse says the game is
// listening, and the question comes round again if nothing is chosen.
async function choose(a, b) {
  mode('choice', [a, b]);const p=await chosen();
  play('ok', { mode: 'self', g: .4 }); mode('none'); await wait(.35); return p.k;
}
// At the practice door two taps brought a key, on the other side.
// Here a person can choose to answer them. Schedule both pairs on
// the audio clock so their spacing survives a slow frame or a pause.
function doorReply(world,c){
  const gap=world.knockGap;
  let reply=null;
  function stop(){
    if(!reply)return;
    for(const s of reply.taps)if(!s.dead){
      if(s.positionAt>now())s.cut();else s.stop(.04);
    }
    reply.voice?.stop(.055);reply=null;
    $('kZ')?.classList.remove('hint');
    if(asked)caption(asked);
  }
  function start(t){
    if(reply){stop();return;}
    for(const v of activeSpeech())if(v.voiceLane==='hint')v.stop(.055);
    const at=t+.045,answer=at+gap+.66;
    const near={fix:true,x:.18,z:-.54,mode:'poi',wet:.16};
    const far={...c,x:-.73,y:-.5,mode:'poi',wet:.11};
    reply={answer,speak:answer+gap+.56,taps:[
      fx('chapel_tap0',{...near,at,g:.74}),
      fx('chapel_tap1',{...near,at:at+gap,g:.70}),
      fx('pass_tap0',{...far,at:answer,g:.87,rate:.96}),
      fx('pass_tap0',{...far,at:answer+gap,g:.73,rate:1.02})
    ]};
    $('kZ')?.classList.add('hint');
    if(S.caps){caption('');$('cap').textContent='You knock twice.';}
  }
  function update(t){
    if(!reply)return;
    if(t>=reply.answer&&!reply.returned){
      reply.returned=true;
      if(S.caps){caption('');$('cap').textContent='Two knocks from your left.';}
    }
    if(t>=reply.speak&&!reply.voice)reply.voice=bark('nr_knock_answer',{...c,priority:'critical'});
    const v=reply.voice;
    if(v&&v.dur>0&&!v.stopping&&t>=v.voiceEnd-.06&&!world.answered){
      world.answered=true;
      PB.caseNotes?.remember('nr_knock_answer',S.scene,'Charlie');
    }
    if(v&&(v.dead||v.stopping||t>=v.voiceEnd+.24))stop();
  }
  return {start,stop,update};
}
async function chosen(memories=[],knock=null){
  const question=lastPrompt,from=lastSaidPos,prior=S.replayAction;
  let beat=now()+.7,again=now()+(S.choiceKind==='brothers'?42:13);
  let playback=null,recall=null;
  const stopMemory=()=>{
    playback?.stop(.08);playback=null;
    if(recall){$('k'+recall.key)?.classList.remove('hint');recall=null;}
  };
  // The last puzzle may have left an instruction in aid. While a decision
  // is open, Repeat belongs to the person who actually asked the question.
  const ask=()=>{
    knock?.stop();stopMemory();
    const voice=question?bark(question,from||undefined):null;
    again=now()+(voice?.dur||0)+24;
  };
  S.replayAction=ask;
  try{
    const p=await until(()=>{
      const t=now();knock?.update(t);
      const answer=take('LR');
      if(answer)return answer;
      if(playback&&(playback.dead||playback.stopping))stopMemory();
      const selected=take(knock?'QEZ':'QE');
      if(selected?.k==='Z'){
        stopMemory();knock.start(t);again=t+42;beat=t+4;
      }else if(selected){
        const row=memories.find(v=>v.key===selected.k);
        if(row){
          knock?.stop();
          const stop=recall===row;
          stopMemory();
          if(!stop){
            recall=row;
            playback=bark(row.line,{fix:true,x:row.key==='Q'?-.28:.28,z:-.81,wet:.02,g:1.15,priority:'critical'});
            $('k'+row.key)?.classList.add('hint');
          }
          again=t+(playback?.dur||0)+36;
        }
      }
      if(t>=beat){beat=t+1.45;if(PB.focus<.2)play('heart',{mode:'self',g:.20});}
      if(t>=again)ask();
      return false;
    });
    for(const v of activeSpeech())if(v.voiceLane==='hint')v.stop(.08);
    return p;
  }finally{knock?.stop();stopMemory();if(S.replayAction===ask)S.replayAction=prior;}
}

// ------------------------------------------------------------------ voices
const WHO = { sys: '', finn: 'Finn', ear: 'Finn', lar: 'Lara', pro: 'You', sla: 'Slater', cha: 'Charlie', mask: 'Captain', mum: 'Mother', tape: 'Tape', tan: 'Tannoy', w1: 'Warden', w2: 'Warden', bnc: 'Doorman', la: 'Lad', lb: 'Other lad', v1: 'Candle seller', v2: 'Mirror seller', v3: 'Snack seller', pre: 'Preacher', bel: 'Bell ringer', seller:'Seller',courier:'Courier',passer:'Passer-by',archivist:'Archivist' };
// The words, rather than an early label, identify the man on the floor.
const speakerName=id=>id===PB.lineTake('e1')||id===PB.lineTake('e2')||id==='e1'||id==='e2'?'Captain':WHO[L[id]?.[0]];
function caption(id) { const l = L[id], c = $('cap'); c.replaceChildren(); delete c.dataset.id; if (!l || !S.caps) return; const w = speakerName(id); if (w) { const b = document.createElement('b'); b.textContent = w; c.append(b, ' '); } c.append(l[1]); c.dataset.id = id; }
const uncap = id => { if ($('cap').dataset.id === id) caption(asked || ''); };
// where each voice sits if the scene does not say
const HOME = { sys: { mode: 'self', g: .9, wet: 0 }, pro: { mode: 'self', g: .85, wet: .34 }, ear: { fix: true, x: 0, z: -.5, g: 1.35, ref: 3, wet: .02 }, finn: { fix: true, x: 0, z: -1.1, g: 1.1, ref: 3, wet: .1 }, tan: { x: 6, z: -14, y: 6, g: 2.2, ref: 5, wet: .7 } };
// Anyone the scene forgot to place stands next to you. Without this they spoke from inside your own head.
const BESIDE={fix:true,x:0,z:-1.1,g:1.15,ref:3,wet:.11};
/* One line of dialogue. Resolves when it ends, or as soon as the player skips it. */
function narrativeBeat(l) {
  // Meaning, not a random timer: sharp calls and closely exchanged questions
  // leave space for action/response, heavier statements get an actual breath.
  const text=l?.[1]?.trim()||'', words=text.split(/\s+/).length;
  if(/[!]$/.test(text))return .055;
  if(/[?]$/.test(text))return .085;
  if(/(?:\.\.\.|…)\s*$/.test(text))return .40;
  if(words<=4)return .07;
  if(l?.[0]==='mum'||l?.[0]==='tape')return .28;
  if(words>=20)return .21;
  return .135;
}
const liveVoice=s=>s.n?.startsWith('v_')&&s.g&&!s.dead&&!s.stopping;
let requestedVoice=false,wanted=false;
const quietVoice={dur:0,dead:true,stopping:true,g:0,stop(){}};
function activeSpeech(){return [...PB.srcs].filter(s=>liveVoice(s)&&s.voiceLane&&s.voiceLane!=='ambient');}
function syncSpeechFocus(){
  // Include directly staged positional testimony as well as foreground
  // line players, but never promote crowds to the foreground lane.
  const active=[...PB.srcs].filter(s=>liveVoice(s)&&(s.voiceLane&&s.voiceLane!=='ambient'&&s.focusEligible!==false||!s.voiceLane&&s.mode==='poi'));
  PB.focusEnd=Math.max(now(),...active.map(s=>s.voiceEnd||((s.startedAt||now())+s.dur)));
}
// A voice cut short must stop holding the floor, or whatever waits for it waits in silence.
PB.onVoiceStop=s=>{
  if(s?.voiceLane==='hint'&&s.asset?.startsWith('v_'))uncap(s.asset.slice(2));
  syncSpeechFocus();
};
// A thought needs a moment after it. Many calls ask for a few hundredths of a
// second, which ran separate people and separate ideas together. In a fight, a
// chase or a warning the short gaps stay.
// Three people carry the story: you, Finn and Charlie. Everyone else stands
// further off, quieter and in the room, so they are never taken for one of them.
const LEADS=new Set(['pro','ear','finn','cha','sys']);
const behind=(who,o)=>{if(!LEADS.has(who)&&o.mode!=='self'){o.g=(o.g??1)*.76;o.wet=Math.min(.6,(o.wet??.1)*1.25+.08);}};
const URGENT=new Set(['spar','arena','ride','duel','pong','epc-hunt','nave']);
const breathing=l=>{const words=(l?.[1]||'').trim().split(/\s+/).length;return Math.min(.95,.42+words*.021);};
let speechEnded=-99;
/* Lines the story does without. The player can hear, find or remember what they said.
   The recordings stay in the game; take a name out of this list to hear it again. */
const CUT=new Set(`n3a_f_relief nr_flood_wall nr_flood_lung nr_shift_train na_r02 na_r04 n3a_r_wire n3a_r_wire_unknown na_r_tin na_r10 da_f_chart2
 nr_stall_cart nr_door_shaun mb2s na_l04 nr_finn_guard nr_mum_bells epal21 nr_mum_wait na_l_out na_l_bench nr_works_two epbw28 nb_w04
 nc_w_dates epd19 epd23 nr_drawer_down nr_steam_hear epc_t15 epc_t25 nc_p_still epc_b8 epc_b14 epc_b25 epc_b4 nc_b_noise nb_r_desk
 s2 s3 nu_v_safe nu_c_after_creep nu_c_tradeoff_pro nc_w_stamp nf_learn_breathe epc_b3 epc_t29 epd30
  nf_rec_tape nf_rec_ask nf_choose_tape nf_hand_trust nf_lara_cold nf_lara_no nf_lara_whatif nf_lara_stop
 nm_arcade_suspicion nm_arcade_mid ag1 dm_arcade_point epc_h2 epc_h3 epc_h10 nf_lara_good`.split(/\s+/).concat(PB.cutLines||[]));
/* Directions a listener may not need. They wait. If the same thing is still being done after a
   while they are spoken once, and Repeat gives them at any time. */
const LATER=new Set(`nr_flood_hiss nr_flood_again na_f15 na_f_chart_use na_r_island nm_mid_seller_return nr_lamp_stop nb_r_chain epbr12
 epbw04 epbw11 nr_works_drain nc_w_pump epd25 nr_shaft_low epc_t20 nc_b_door
 nu_v_route nu_c_route nu_c_free_move lw_churchIntro nr_steam_bolt epc_t31 nc_b_deck nc_b_spans n3f_cap_guard nr_steam_hatch nc_p_entry
 mb4 mb5 na_f07 epaf27`.split(/\s+/));
let pending=null;
const dropped=id=>{const t=PB.lineTake(id);return CUT.has(id)||CUT.has(t)?'cut':LATER.has(id)||LATER.has(t)?'later':'';};
setInterval(()=>{
  if(!pending||PB.isFrozen?.()||!PB.ctx)return;const p=pending;
  if(p.scene!==S.scene){pending=null;return;}
  if(S.mode==='none'||S.mode==='skip'||S.mode==='choice'){if(p.open)pending=null;return;}
  p.open??=now();
  // Getting closer to where you are going is not being stuck.
  if(S.goal&&Number.isFinite(S.goal.x)){const d=rel(S.goal.x,S.goal.z).d;if(!(d>(p.best??Infinity)-1.2)){p.best=d;p.open=now();}}
  if(now()-p.open<16||activeSpeech().length||PB.focus>.15||S.world?.quiet)return;
  pending=null;bark(p.id,p.pos||undefined);
},400);
/* Nobody is left standing in the dark. When the game waits for you and you have done nothing for half a minute, it says what
   you can do; if you still do nothing it says so again after one minute, then two, then four. Any control starts the count again.
   A place's own hint, the choice being asked or the way to go: whatever Repeat would say. Where someone is listening for you
   the hint about him comes first and the way after it. */
const idle={since:0,told:0,spoke:-99,count:0,log:[]};PB.idle=idle;
setInterval(()=>{
  if(!PB.ctx||S.scene<0||PB.isFrozen?.())return;const t=now();
  if(S.mode==='none'||S.mode==='skip'||PB.zoomOn||surveyActive||S.world?.repeating||Object.values(held).some(Boolean)){idle.since=t;return;}
  if(activeSpeech().some(v=>v.voiceLane==='script'||v.voiceLane==='hint')){idle.spoke=t;return;}
  if(t-idle.since<30*2**Math.min(3,idle.told)||t-idle.spoke<12||PB.focus>.15)return;
  const watched=!!S.world?.quiet,first=idle.told%2===0,before=new Set(PB.srcs);idle.told++;idle.since=t;
  const spoken=()=>[...PB.srcs].find(s=>!before.has(s)&&s.n?.startsWith('v_'))?.n||null;
  wanted=true;try{
  if(watched&&first&&L[S.aid])bark(S.aid);
  else if(S.mode==='choice'&&!S.replayAction&&!L[S.aid]&&L[lastSaid])bark(lastSaid,lastSaidPos||undefined);
  else repeatImpl();
  if(!first&&!spoken()&&L[S.aid])bark(S.aid);   // the sound again the first time, then what to do with it
  }finally{wanted=false;}
  const note={scene:S.scene,mode:S.mode,area:S.world?.area||S.area||'',phase:S.world?.phase||S.world?.task||'',said:spoken(),heard:null};idle.count++;idle.log.push(note);if(idle.log.length>60)idle.log.shift();
  // Some answers are the sound itself, a moment later: the tune again, or the bells.
  const fresh=()=>[...PB.srcs].find(s=>!before.has(s)&&!s.loop&&!s.ownFoot&&!s.footResidue&&s.mode==='poi'&&!s.voiceRole)?.n||null;
  wait(1.2).then(()=>{note.said??=spoken();note.heard=fresh();return wait(2.8);}).then(()=>{
    note.said??=spoken();note.heard??=fresh();
    if(!note.said&&!note.heard&&S.scene===note.scene&&S.mode===note.mode&&!Object.values(held).some(Boolean)&&L[S.aid]&&!surveyActive){note.quiet=S.aid;wanted=true;bark(S.aid);wanted=false;note.said=spoken();}
    note.done=true;
  },()=>{note.done=true;});
},500);
const PLACE_FIRST=6.5;let arrived=-99,motherSpoke=-99;
async function say(id,pos,{gap=null,skip=true,answer=null}={}){
  const drop=answer?'':dropped(id);
  if(drop){
    PB.caseNotes?.record(id,PB.lineTake(id),S.scene,S.practice);
    if(drop==='later'){pending={id,pos,scene:S.scene};S.aid??=id;}
    await wait(.12);return quietVoice;
  }
  const l=L[PB.lineTake(id)];if(gap===null)gap=narrativeBeat(l);
  const calm=!URGENT.has(S.mode)&&!answer&&!/!$/.test((l?.[1]||'').trim());
  if(calm)gap=Math.max(gap,breathing(l));
  // A new place is heard before anyone talks about it.
  if(calm&&S.scene>0&&now()-arrived<PLACE_FIRST)await wait(PLACE_FIRST-(now()-arrived));
  // Let the thing that just happened be heard before anyone talks about it.
  if(calm&&now()-speechEnded>.3){
    const latest=Math.max(-99,...[...PB.srcs].filter(s=>!s.loop&&s.mode==='poi'&&!s.voiceRole&&!s.ownFoot&&!s.footResidue&&s.g>.3).map(s=>s.startedAt||-99));
    const since=now()-latest;if(since<.55)await wait(.55-since);
  }
  // Authored dialogue has priority over incidental navigation barks. Direct
  // distant crowd voices stay spatially in the world and are not dialogue.
  for(const b of activeSpeech())if(b.voiceLane==='hint'||b.voiceLane==='direct')b.stop(.055);
  for(const a of PB.srcs)if(liveVoice(a)&&a.voiceLane==='ambient')a.stop(.09);
  // Protect the first consonant without inserting a delay in an already
  // quiet/ducked exchange. Anticipatory fade is below a normal turn gap.
  if(PB.focus<.3){PB.prepareSpeech?.(.17);await wait(.10);}
  const o={voiceLane:'script',mode:'poi',g:1.15,ref:3,...(HOME[l[0]]||!pos&&l[0]!=='tape'&&BESIDE||{}),...(pos||{})};
  behind(l[0],o);
  // Mother is only ever in your head. The same thing happens every time: the real place goes dull and far off, and her music box starts.
  let box=null;const inside=l[0]==='mum';
  if(inside){
    PB.memory=true;const fresh=now()-motherSpoke>20;
    box=play('mbox',{fix:true,x:0,z:-.55,g:fresh?.5:.3,wet:.1,mode:'poi'});if(fresh)await wait(1.7);
  }else PB.memory=false;
  const s=play('v_'+id,o),voiced=s.asset?.startsWith('v_')?s.asset.slice(2):id;
  s.voiceLane='script';s.focusEligible=true;s.voiceEnd=now()+s.dur;syncSpeechFocus();caption(voiced);lastSaid=voiced;lastSaidPos=pos||null;
  lastPrompt=PB.lineTake(id)===voiced?id:voiced;
  const end=s.voiceEnd+gap,show=skip&&!answer&&S.mode==='none',spar=skip&&S.mode==='spar';
  if(show)mode('skip');
  if(spar)while(take('skip')){ /* Discard skips between lines. */ }
  // Some questions end before the spoken button labels. Offer controls
  // at that pause. Leave the response queued for chosen(), exactly once.
  let offered=false;
  await until(()=>{
    const t=now();
    if(answer&&!offered&&t>=Math.min(end,s.startedAt+answer.after)){
      mode('choice',answer.labels);offered=true;
    }
    // A press meant for what came just before must not lose the start of a line
    if((show||spar)&&t<s.startedAt+.6)take(['skip']);
    return t>=end||((show||spar)&&t>=s.startedAt+.6&&take(['skip']))||(offered&&presses.some(p=>(S.choiceKind==='brothers'?'LRQEZ':'LR').includes(p.k)));
  });
  if(show&&S.mode==='skip')mode('none');
  speechEnded=now();
  if(inside){motherSpoke=now();PB.memory=false;box.stop(1.4);}
  if(now()<end-gap)s.stop(.05);syncSpeechFocus();uncap(voiced);PB.caseNotes?.record(id,voiced,S.scene,S.practice);
  if(s.dur>0)PB.caseNotes?.remember(voiced,S.scene,speakerName(voiced)||'Instruction');
  return s;
}
const bark=(id,pos)=>{
  if(dropped(id)==='cut'&&!wanted)return quietVoice;   // a line the story does without still answers anyone who asks, or is stuck
  const same=[...PB.srcs].find(s=>s.n==='v_'+id&&liveVoice(s)&&s.voiceLane!=='ambient');if(same)return same;
  const active=activeSpeech();if(active.some(s=>s.voiceLane==='script'||s.voiceLane==='direct'))return quietVoice;
  // Explicit Repeat can replace an incidental hint; never stack two barks.
  if(active.length&&!requestedVoice&&pos?.priority!=='critical')return quietVoice;
  for(const b of active)if(b.voiceLane==='hint')b.stop(.055);
  const l=L[id];if(!l){console.warn('Unknown voice',id);return quietVoice;}
  for(const a of PB.srcs)if(liveVoice(a)&&a.voiceLane==='ambient')a.stop(.09);
  PB.prepareSpeech?.(.10);
  const s=play('v_'+id,{voiceLane:'hint',mode:'poi',g:1.1,ref:3,...(HOME[l[0]]||!pos&&l[0]!=='tape'&&BESIDE||{}),...(pos||{})});
  const voiced=s.asset?.startsWith('v_')?s.asset.slice(2):id;
  s.voiceLane='hint';s.focusEligible=!/^(mc|dg|dy)/.test(id);s.voiceEnd=now()+s.dur;
  caption(voiced);syncSpeechFocus();const noteScene=S.scene,notePractice=S.practice;wait(s.dur+.3).then(()=>{if(!s.stopping&&$('cap').dataset.id===voiced)uncap(voiced);if(S.scene===noteScene&&!s.stopping)PB.caseNotes?.record(id,voiced,noteScene,notePractice);syncSpeechFocus();},()=>{});return s;
};
// Let the actual object be heard first. If the player immediately acts,
// there is no cut-off voice. Repeat remains instantaneous. The clock is
// audio time so a pause never consumes the chance to notice something.
// Everything is explained once. After that the object itself is the cue, and the
// words come back only for someone who has stayed there a while without acting.
const STUCK=11;
const coached=id=>store.get('coached',[]).includes(id);
const coach=id=>{if(!coached(id))store.set('coached',[...store.get('coached',[]),id]);};
function proximityHint(delay=.58,kind='near'){
  let object=null,entered=0,spoken=false,touched=false;
  const history=new Map();
  return id=>{
    const t=now();
    if(object!==id){object=id;entered=t;spoken=touched=false;}
    if(object&&!touched&&coached(kind)&&S.mode==='walk'&&t-entered>.12){touched=true;me_('tick',.2);}
    if(!object||spoken||S.mode!=='walk'||t-entered<(coached(kind)?STUCK:delay)||t-(history.get(id)??-Infinity)<14)return false;
    if(PB.focus>.16||PB.zoomOn||surveyActive||pressedInteract()||activeSpeech().length)return false;
    history.set(id,t);spoken=true;coach(kind);
    return true;
  };
}
const pressedInteract=()=>held.I||presses.some(p=>p.k==='I');
/* Optional exploration has intentional exits. Simply walking past the main
   destination must never confiscate a player's chance to investigate.
   Entering range gives a contextual spoken cue once; Interact alone commits. */
function setConfirmGoal(goal,r,line){
  S.goal={...goal,confirm:true,confirmRadius:r,confirmLine:line,confirmPrompted:false};
  return S.goal;
}
function confirmArrival(goal,r,map,line){
  if(rel(goal.x,goal.z).d>=r||(map&&!map.sight(me,goal))){
    if(S.goal?.confirm){S.goal.enteredAt=null;S.goal.stopped=false;}
    return false;
  }
  // A latched Walk should not carry a one-finger player through the
  // interaction radius. A held key can continue. A second tap can leave.
  if(S.goal?.confirm&&!S.goal.stopped){
    releaseLatch('F');S.goal.stopped=true;
  }
  if(take('I')){
    // The controls can be cut short. A person who is speaking to you can't.
    if(L[line]?.[0]==='ear')for(const src of PB.srcs)if(src.n==='v_'+line&&!src.dead&&!src.stopping)src.stop(.06);
    syncSpeechFocus();return true;
  }
  if(S.goal?.confirm&&!S.goal.confirmPrompted){
    S.goal.enteredAt??=now();
    if(now()-S.goal.enteredAt>(coached(line)?STUCK:.31)&&PB.focus<.18&&!PB.zoomOn&&!surveyActive&&
       ![...PB.srcs].some(liveVoice))if(bark(line).dur>0){S.goal.confirmPrompted=true;coach(line);}
  }
  return false;
}
/* The Repeat button: says what to do again, whenever it is wanted. */
function repeatImpl() { if(S.mode==='walk'&&S.goal?.confirm&&rel(S.goal.x,S.goal.z).d<S.goal.confirmRadius&&(!PB.map||PB.map.sight(me,S.goal))){bark(S.goal.confirmLine);return;} if(S.replayAction){S.replayAction();return;} if(S.mode==='walk'&&S.scene===2&&S.world?.tapeReady&&!S.goal?.listen){bark('n4m_tape_near');return;} if(S.mode==='walk'&&S.scene===2&&S.world?.near&&!S.goal?.listen){bark('lw_nearPerson');return;} if(S.mode==='walk'&&(S.scene===2||S.scene===7)&&S.nav&&!S.goal?.listen){const a=rel(S.nav.x,S.nav.z).a;bark(Math.abs(a)<.4?'hf':Math.abs(a)>2.3?'hb':a<0?'hl':'hr');return;} if (S.mode === 'bells' && S.replayTune) { S.replayTune(); return; } const id = S.aid; if(S.mode==='arena'&&id&&!combatAsset(id)){combatHint(id);return;} if (!id || S.mode === 'none' || S.mode === 'skip' || [...PB.srcs].some(s => s.n === 'v_' + id && s.g)) return; bark(id, HOME[L[id][0]] ? {} : { fix: true, x: .1, z: -1.2, g: 1.2 }); }
function repeat(){requestedVoice=wanted=true;try{return repeatImpl();}finally{requestedVoice=wanted=false;goalAgain();}}
// Repeat also lets you hear the thing itself: the sound you are walking towards, once, from the way that leads to it.
let goalAgainAt=-9;
function goalAgain(){
  const c=S.goalCall,p=S.nav,t=now();if(S.mode!=='walk'||!c||!p||t-goalAgainAt<2)return;goalAgainAt=t;
  const s=play(c.name,{x:p.x,z:p.z,rate:c.rate,ref:7,wet:.25,mode:'poi',skipMap:true,g:1.25,loop:c.loop,priority:'critical',at:t+.75});
  if(c.loop)wait(2.4).then(()=>s.stop(.3),()=>{});
}
/* Holding Listen clicks a tongue once. Each wall ahead, behind and to the sides answers from its own
   side and after its own delay; an opening stays silent. So a room can be measured without a word.
   Delays are two and a half times life, so a beginner can hear them apart. Not where someone is listening. */
let clickAt=-9;
function clickRoom(map,quiet){
  const t=now();if(quiet||t-clickAt<1.1)return;clickAt=t;
  play('tick',{fix:true,x:0,y:-.12,z:-.4,mode:'poi',g:.5,ref:3,wet:.55,invariant:true,ownFoot:true});
  for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    let d=.5;const X=Math.sin(me.h+a),Z=-Math.cos(me.h+a);while(d<15&&map.clear(me.x+X*d,me.z+Z*d))d+=.25;
    if(d>=15)continue;
    play('tick',{fix:true,x:Math.sin(a)*2.2,y:0,z:-Math.cos(a)*2.2,mode:'poi',g:.62/(1+d*.10),ref:3,wet:.12,rate:1-.006*d,invariant:true,ownFoot:true,at:t+d*2/343*2.5});
  }
}
// Survey is opt-in and separate from Repeat/main-route guidance. It never
// moves the listener, names an undiscovered object or runs during a danger mode.
let surveyLast=-99,surveyCursor=0,surveyActive=false,surveyRevision=0,surveyHintAt=-999,surveyFacing=null,surveyOrigin=null;
function cancelSurvey(){surveyRevision++;surveyActive=false;for(const a of PB.srcs)if(a.n==='v_no_survey_hint'||a.n==='v_no_survey_empty'||(a.n.startsWith('key_touch')||a.n.startsWith('v_n5o_bearing_')))a.stop(.05);syncSpeechFocus();}
async function survey(){
  if(S.mode!=='walk'||!PB.map||!Array.isArray(S.surveyLandmarks)||surveyActive||now()-surveyLast<1.1||PB.focus>.26||activeSpeech().length)return;
  surveyLast=now();surveyActive=true;const scene=S.scene,map=PB.map,rev=++surveyRevision;
  const unseen=S.surveyLandmarks.filter(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.z)&&!v.found&&v.kind!=='route'&&!String(v.id).startsWith('route-')&&v.id!=='tower-panel'&&rel(v.x,v.z).d>1.5&&rel(v.x,v.z).d<26);
  unseen.sort((a,b)=>rel(a.x,a.z).d-rel(b.x,b.z).d);
  // Voluntary egocentric scan. Closest physically navigable doorways
  // are preferred in the direction the listener is facing. Turning or
  // moving resets the cycle; repeating from the same spot cycles alternatives.
  const candidates=unseen.slice(0,6).map(item=>{const place=map.route(item),p=rel(place.x,place.z);return {item,place,p};})
    .filter(v=>map.sight(me,v.place))
    .sort((a,b)=>(Math.abs(a.p.a)*5+Math.min(a.p.d,26)*.12)-(Math.abs(b.p.a)*5+Math.min(b.p.d,26)*.12));
  const turn=surveyFacing===null?Infinity:Math.abs(Math.atan2(Math.sin(me.h-surveyFacing),Math.cos(me.h-surveyFacing)));
  if(turn>.24||!surveyOrigin||Math.hypot(me.x-surveyOrigin.x,me.z-surveyOrigin.z)>1.0)surveyCursor=0;
  surveyFacing=me.h;surveyOrigin={x:me.x,z:me.z};
  try {
    if(!candidates.length){const b=bark('no_survey_empty');await wait(b.dur+.08);return;}
    const item=candidates[surveyCursor++%candidates.length].item;
    // A one-time explanation and occasional refresher, not a repeated line
    // obstructing the optional spatial signal on every intentional survey.
    if(now()-surveyHintAt>90){const b=bark('no_survey_hint');if(b.dur>0){surveyHintAt=now();await wait(b.dur+.05);}}if(rev!==surveyRevision||S.scene!==scene||S.mode!=='walk'||PB.map!==map)return;
    const place=map.route(item);if(!map.sight(me,place))return;const direction=rel(place.x,place.z).a;
    const label=Math.abs(direction)<.42?'ahead':Math.abs(direction)>2.35?'behind':direction<0?'left':'right';
    // Two colocalized physical clicks at the accessible doorway, not a
    // synthetic compass or perpetual tracking beacon; re-survey if desired.
    for(let i=0;i<2;i++){if(rev!==surveyRevision||S.scene!==scene||S.mode!=='walk'||PB.map!==map)return;fx('key_touch'+i,{x:place.x,z:place.z,mode:'poi',skipMap:true,g:.94,ref:7,wet:.14,rate:.98+i*.04,invariant:true});await wait(.24);}
    if(levels.bearing&&rev===surveyRevision&&S.scene===scene&&S.mode==='walk'&&PB.map===map){const v=bark('n5o_bearing_'+label);if(v.dur>0)await wait(v.dur+.05);}
    if(S.caps&&S.scene===scene&&S.mode==='walk'&&!$('cap').dataset.id){const text='An unexplored sound: '+label+'.';$('cap').textContent=text;wait(2.2).then(()=>{if($('cap').textContent===text)$('cap').textContent='';},()=>{});}
  }catch(e){if(!(e instanceof PB.Stop))console.warn('Survey',e);}
  finally{if(rev===surveyRevision)surveyActive=false;}
}
/* A hidden tape. Found ones stay found, and can be heard again from the title page. */
async function tape(n) {
  const got = store.get('tapes', []); if (!got.includes(n) && n < 4) store.set('tapes', [...got, n].sort()); if (n === 4) store.set('last', true);
  me_('tapeon', .5); await wait(.5); const h = play('tapehiss', { fix: true, x: 0, z: -.7, g: .4, loop: true }); await say('x' + n, { fix: true, x: 0, z: -.7, radio: true }); h.stop(.2); await wait(.2);
}
const fx = (n, o) => play(n, { ref: 3, ...o });
// Signals from the game itself stay outside its world: nothing there makes them.
// Everything else you do happens in the room, in front of you or underfoot, and the room answers.
const OUTSIDE=new Set(['good','no','ok','zin','zout','win','lose','point','woosh','heart']);
const UNDERFOOT=new Set(['trip','bump','clunk']);
const me_ = (n, g = .6) => play(n, OUTSIDE.has(n)?{ mode: 'self', g, wet:0 }:{ mode:'poi', fix:true, x:0, y:UNDERFOOT.has(n)?-1:-.25, z:-.55, ref:3, wet:.3, invariant:true, g:g*1.05 });
const put = (x, z, h = 0) => { me.x = x; me.z = z; me.h = h; };
const V = (...p) => Object.keys(L).filter(k => p.some(q => typeof q === 'string' ? k === q : q.test(k))).map(k => 'v_' + k);
const tick = f => { ticks.add(f); return () => ticks.delete(f); };

// ------------------------------------------------------------------ 0. the lesson
// The opening is in epic-part-e.js with the other places made for 1.8. It keeps
// index 0, so a new story still starts here.
const SC = [];
SC.push({name:'The lesson',need:()=>[],async go(){}});

// ------------------------------------------------------------------ 1. the ride
/* A single vehicle. The pulse rates of the recorded quad are the
   reference for each layer. Pitch follows the gearbox, with a separate
   overrun on release. The listener stays on the saddle until dismount. */
function motorbike(){
  const at={fix:true,mode:'poi',priority:'critical',ref:3,wet:.03,loop:true,g:0};
  const layers=[['quad_idle',1440],['quad',2920],['quad_hard',3930],['quad_coast',3540]].map(([n,base])=>({base,s:play(n,{...at,x:0,y:-.75,z:-.45})}));
  const tyres=[-1,1].map((side,i)=>({side,s:play('quad_tyre'+i,{...at,x:side*.95,y:-1.0,z:.12})}));
  const air=[-1,1].map((side,i)=>({side,s:play('wind',{...at,x:side*1.0,z:-.22,wet:0,rate:1.12+i*.17})}));
  const B={v:0,target:0,rpm:1500,lean:0,threat:false,level:1,road:0};
  let gear=0,shift=0,coast=0,nextPost=9,nextBump=now()+3.4,flare=0,post=0,postSide=1,left=false;
  const tops=[.30,.58,1.25];
  B.go=v=>{B.target=v;};
  B.jolt=()=>{flare=-.5;B.v*=.62;};
  B.drive=()=>{flare=.62;}; // out of the lean and back on the throttle
  B.rideOff=()=>{left=true;gear=0;const t0=now();tick((dt,t)=>{const d=1+Math.pow(t-t0,1.7)*7;for(const q of [...layers,...tyres]){q.s.fix=false;q.s.z=-d*.92-.3;q.s.x=(q.side||0)*.5+d*.42;q.s.y=-.7;}});};
  tick((dt,t)=>{
    B.v+=(B.target-B.v)*Math.min(1,dt*(B.target>B.v?.95:1.9));
    const previousGear=gear;
    if(shift<=0&&gear<2&&B.v>tops[gear]&&B.target>B.v+.01){gear++;shift=.20;}
    if(shift<=0&&gear>0&&B.v<tops[gear-1]*.72){gear--;shift=.14;}
    if(gear!==previousGear&&!left&&!B.threat){
      fx(gear>previousGear?'quad_shift0':'quad_shift1',{fix:true,x:-.22,y:-.84,z:-.21,
        g:.48*B.level*(1-.50*PB.give),ref:3,wet:.025,rate:rnd(.959,1.035)});
    }
    shift-=dt;flare*=Math.pow(.02,dt);
    const lo=gear?tops[gear-1]*.72:0,k=clamp((B.v-lo)/(tops[gear]-lo),0,1.1),hill=(Math.sin(B.road/19)*.6+Math.sin(B.road/8.3+1)*.4)*Math.min(1,B.v),pull=clamp((B.target-B.v)*3+hill*.45-Math.abs(B.lean)*.5,-.5,1);
    const want=B.v<.03?1440:(gear?2350:1720)+k*2360+pull*375+flare*980
      -(shift>0?600:0)+hill*226-Math.abs(B.lean)*380;
    B.rpm+=(clamp(want,1310,4930)-B.rpm)*(1-Math.exp(-dt*8.5));
    const voice=1-.43*PB.give,clear=B.threat?.63:1;
    const lift=clamp((B.v-B.target)*3+.31*Math.abs(B.lean)-pull*.25,0,1)
      *clamp((B.rpm-2050)/730,0,1);
    coast+=(lift-coast)*(1-Math.exp(-dt*7.8));
    const drive=1-coast*coast*.84;
    // Equal-power blends of adjacent RPM ranges. Far from its recorded
    // speed each take has faded to zero before its pitch reaches the limit.
    const low=clamp((B.rpm-1680)/910,0,1)*Math.PI*.5;
    const high=clamp((B.rpm-3030)/940,0,1)*Math.PI*.5;
    const weights=[Math.cos(low),Math.sin(low)*Math.cos(high),Math.sin(high)];
    const transmission=shift>0?.58+.42*Math.cos(shift*7):1;
    const level=B.level*voice*clear*(.68+.29*Math.min(1,B.v)+.11*pull)*transmission;
    layers.forEach((q,i)=>{
      q.s.g=(i===3?coast*.94:weights[i]*Math.sqrt(drive))*level;
      q.s.speed(clamp(B.rpm/q.base,.675,i===0?1.66:1.33),.035);
      if(!left)q.s.x=B.lean*.26;
    });
    for(const q of tyres){
      q.s.g=Math.pow(Math.min(1.1,B.v),.86)*.54*voice*clear*(1+.47*B.lean*q.side);
      q.s.speed(clamp(.70+B.v*.46,.67,1.34),.085);
    }
    for(const q of air){q.s.g=left?0:Math.pow(Math.min(1.15,B.v),1.5)*.105*(1-.25*PB.give)*(1+.22*Math.sin(t*1.7+q.side)*Math.sin(t*.61))*clear*(1+.45*B.lean*q.side);}
    if(left)return;
    B.road+=B.v*17*dt;
    if(B.road>nextPost){nextPost=B.road+(PB.focus>.3?rnd(13,24):rnd(7,17));
      // Things keep going by while people talk, further out and softer. A road that stops for a conversation is a parked bike.
      if(!B.threat&&B.v>.35){postSide=Math.random()<.72?-postSide:postSide;const v=B.v*17,s=fx('ride_post'+(post++%4),{x:postSide*(rnd(1.7,2.9)+PB.focus*.9),z:-v*.23,g:.72-.26*PB.give,ref:3,wet:.02});
        const side0=Math.sign(s.x);
        // Steer one way and the roadside slides the other. It never crosses over you, so left stays left.
        const off=tick(d=>{s.z+=v*d;s.x=side0*clamp(side0*s.x-side0*B.lean*B.v*3.4*d,.85,4.6);if(s.dead)off();});}
    }
    if(t>nextBump){nextBump=t+rnd(2.2,5.6)/Math.max(.35,B.v);if(B.v>.3&&!B.threat){flare=.75;fx('quad_bump'+Math.floor(rnd(0,3)),{fix:true,mode:'poi',x:rnd(-.25,.25),y:-.9,z:-.35,g:.58*voice,wet:.03});}}
  });
  return B;
}
SC.push({ name: 'The ride', need: () => [...V('rx','rb1','rb2','rb3','no_wake','no_docs','no_question','no_dodge','no_good','no_miss','no_saved_cb','no_saved_pro','no_left_cb','no_left_pro','no_sound','no_quiet','no_now','no_queen','no_city','no_radio','no_parting','no_finn_reply'), 'quad_idle','quad','quad_hard','quad_coast','quad_shift0','quad_shift1','quad_tyre0','quad_tyre1','quad_bump0','quad_bump1','quad_bump2','quad_slide0','quad_slide1','quad_start','ride_post0','ride_post1','ride_post2','ride_post3','mega_call0','mega_call1','mega_call2','mega_miss0','mega_miss1','mega_hit0','mega_hit1','wind', 'mega', 'queen','mride','siren','cloth','breath','ns_wind_shear'], async go() {
  PB.setRoom(.5,.09,5100,.025);put(0,0);
  const finn={fix:true,x:.1,z:-.95,g:1.35};
  // Someone climbs on, the starter turns, the engine catches: the listener knows what
  // they are sitting on before anything has to be understood from it.
  me_('cloth',.34);await wait(.22);
  fx('quad_start',{fix:true,mode:'poi',x:0,y:-.75,z:-.45,g:.84,ref:3,wet:.04});await wait(1.49);
  const bike=motorbike();await wait(.30);bike.go(.42);
  await say('no_wake',finn,{gap:.03});bike.go(.72);await wait(.55);
  // One call on each side, on their own, before the rule is spoken.
  bike.threat=true;
  for(const [side,i] of [[-1,0],[1,1]]){fx('mega_call'+i,{fix:true,x:side*7,z:-5,g:2.3,ref:6,mode:'poi',wet:.10});await wait(.62);}
  await say('no_dodge',finn,{gap:.025});bike.threat=false;
  let lean=0,leanT=-9,sway=0,helpQueued=false,calls=0;
  S.aid='no_dodge';mode('ride');
  S.replayAction=()=>{if(S.mode==='ride')helpQueued=true;};
  const music=play('mride',{mode:'music',loop:true,g:.16,sync:true});
  tick((dt,t)=>{
    const p=take('LR');
    if(p){
      const to=p.k==='L'?-1:1;
      if(to!==lean||t-leanT>.5){
        fx('quad_slide'+(to<0?0:1),{fix:true,mode:'poi',x:to*.38,y:-.95,z:.1,g:.34,wet:.03});
        fx('cloth',{fix:true,mode:'poi',x:to*.28,y:-.14,z:-.25,g:.18,rate:rnd(.88,1.12),wet:.025});
      }
      lean=to;leanT=p.t;
    }
    const go=S.mode==='ride'&&leanT>=0?lean:0;
    sway+=(go-sway)*(1-Math.exp(-dt*7));bike.lean=sway;
  });
  async function explain(big){
    helpQueued=false;mode('none');music.fade(.045,.22);
    await say('no_dodge',finn,{skip:false,gap:.14});
    music.fade(big?.46:.32,.25);mode('ride');await wait(.24);
  }
  // The queen stays behind. Her brood overtakes alongside us in the
  // final wave. They always stay on the same side of the listener.
  async function mega(side,T,big,coach){
    const t0=now(),base=big?.84:rnd(.95,1.06),start=big?118:48;
    lean=0;leanT=-9;bike.threat=true;
    const bearing=start*Math.PI/180;
    const from={fix:true,x:side*14.2*Math.sin(bearing),z:-14.2*Math.cos(bearing),mode:'poi'};
    const m=play('mega',{...from,loop:true,g:3.6,ref:4,rate:base,wet:.08});
    const call=fx('mega_call'+(calls%3),{...from,g:big?2.9:2.5,ref:6,rate:big?.82:rnd(.94,1.08),wet:.10});
    let k=0,last=t0;
    const off=tick((dt,t)=>{
      // A practice pass can pull alongside and match our speed. The
      // player has time to make a first deliberate response or ask Finn.
      k+=Math.max(0,t-last)/T;last=t;
      if(coach&&leanT<t0)k=Math.min(.57,k);
      const c=Math.min(1,k),d=1.5+12.7*Math.pow(1-c,1.2);
      const a=(start+(86-start)*c*c)*Math.PI/180;
      m.x=side*Math.max(.65,d*Math.sin(a)-side*sway*1.22);
      m.z=-d*Math.cos(a);m.g=3.6-1.5*c;
      if(!call.dead){call.x=m.x;call.z=m.z;}
      if(!m.pitchAt||t>=m.pitchAt){
        m.speed(base*(1+.21*c*c),.07);m.pitchAt=t+.08;
      }
    });
    await until(()=>k>=1||helpQueued);off();
    if(helpQueued){
      // Cancel without scoring a miss. The same side and call start
      // again after the instruction, with a fresh response window.
      m.stop(.12);call.stop(.10);bike.threat=false;lean=0;
      await wait(.24);return null;
    }
    calls++;
    const ok=leanT>=t0&&lean===-side;
    let pass;
    if(ok){
      pass=fx('mega_miss'+(calls%2),{fix:true,x:side*1.15,z:-.35,g:1.25,ref:3,mode:'poi',wet:.06});
    }else{
      fx('mega_hit'+(calls%2),{fix:true,x:side*.7,z:-.25,g:1.27,ref:3,mode:'poi',wet:.06});
      me_('breath',.5);bike.jolt();
    }
    // A stopped source has a frozen panner. Carry the animal past the
    // ear first, reducing its speed and level before retiring the loop.
    const passed=now();m.speed(base*(ok?.80:.89),.045);
    const away=tick((dt,t)=>{
      if(!m.stopping){
        m.z+=(ok?15:9)*dt;m.x+=side*1.9*dt;
        m.g=2.1*Math.exp(-(ok?9:7)*(t-passed));
        if(t-passed>.23)m.stop(.075);
      }
      if(pass&&!pass.dead){pass.z+=9.4*dt;pass.x+=side*1.7*dt;}
      if(m.dead&&(!pass||pass.dead))away();
    });
    bike.threat=false;await wait(ok?.42:.55);
    if(lean)bike.drive();
    lean=0;return ok;
  }
  let good=0,lastWarning='';
  async function wave(spec,big=false){
    let misses=0,coached=false;
    for(let i=0;i<spec.length;i++){
      const [side,T,space]=spec[i];
      let ok=null;
      while(ok===null){
        if(helpQueued){await explain(big);continue;}
        ok=await mega(side,T*pace()*(misses?1.13:1),big,coached);
      }
      if(ok){good++;misses=0;await wait(space);}
      else {
        await wait(.12);misses++;
        // No accumulating strikes across scenes. After two misses in a
        // row, retry just this approach with an untimed first response.
        if(misses===2&&!coached){
          coached=true;S.falls++;mode('none');music.fade(.08,.3);
          await say('rx',finn,{skip:false,gap:.10});
          helpQueued=true;i--;
        }else if(!big&&!helpQueued){
          const choices=['rb1','rb2','rb3'].filter(k=>k!==lastWarning);lastWarning=pick(choices);
          mode('none');await say(lastWarning,finn,{skip:false,gap:.05});mode('ride');
        }
        await wait(Math.max(.12,space*.55));
      }
    }
    if(helpQueued)await explain(big);
  }
  // First pair: a readable answer on both sides, followed by a brief calm
  // that gives weight to the rescued/left Shaun history.
  bike.go(.80);await wait(.35);
  await wave([[-1,3.4,.45],[1,3.0,.12]]);
  mode('none');music.fade(.03,.28);bike.go(.55);
  await say(good===2?'no_good':'no_miss',finn,{gap:.055});
  await say('no_docs',finn,{gap:.201});await say('no_question',null,{gap:.153});
  await say(S.saved?'no_saved_cb':'no_left_cb',finn,{gap:S.saved?.37:.66});
  await say(S.saved?'no_saved_pro':'no_left_pro',null,{gap:.38});
  // The bike coasts and everything drops away. Let the silence itself be a clue; the
  // queen is a distant event behind, not a false left/right cue.
  bike.go(.10);bike.level=.45;const shear=fx('ns_wind_shear',{x:1,z:8,g:.24,ref:4,wet:.04});await wait(.85);shear.stop(.15);await wait(.40);
  await say('no_sound',null,{gap:.12});
  const tremor=fx('queen',{x:1,z:22,g:.75,ref:6,wet:.15});await wait(.57);
  await say('no_quiet',finn,{gap:.04});tremor.stop(.28);
  bike.level=1;bike.go(1.0);music.fade(.42,.32);
  await say('no_now',finn,{skip:false,gap:.025});await wait(.55);
  mode('ride');music.fade(.32,.4);
  const s=Math.random()<.5?-1:1;
  await wave([[s,2.75,.20],[-s,2.35,.75],[-s,2.75,.12],[s,2.15,.25]]);
  // False relief, then the reveal behind. Pause never competes with a
  // required input; the faster final wave starts after the full warning.
  mode('none');music.fade(.10,.24);bike.go(.62);await wait(.62);
  const rearQueen=fx('queen',{x:0,z:9,g:2.4,ref:6,mode:'poi'});await wait(.66);
  await say('no_queen',finn,{skip:false,gap:.025});rearQueen.stop(.13);bike.go(1.18);await wait(.45);music.speed(1.08,.2);music.fade(.46,.28);
  mode('ride');
  await wave([[-s,2.2,.10],[s,1.95,.20],[s,2.1,.10],[-s,1.8,.12]],true);
  // Open up the space and let the distant city replace the chase before
  // the final hand-over; the objective remains explicit.
  mode('none');S.replayAction=null;music.stop(.68);bike.go(.45);
  const city=play('siren',{x:6,z:-40,g:.9,ref:8,wet:.5});const approachCity=tick(dt=>{if(city.dead){approachCity();return;}city.z=Math.min(-18,city.z+dt*2.1);});await wait(.64);
  await say('no_city',finn,{gap:.12});bike.go(0);await wait(.5);me_('cloth',.5);
  await say('no_radio',finn,{gap:.045});
  // Off the bike and on to your own feet.
  footstep(-1,{surface:'grit',run:true,g:1.05,wet:.08});await wait(.24);footstep(1,{surface:'grit',run:true,g:1.15,wet:.08});await wait(.30);
  await say('no_parting',null,{gap:.035});await say('no_finn_reply',finn,{gap:.035});
  bike.go(1);bike.rideOff();await wait(.9);
  for(let i=0;i<5;i++){footstep(i%2?1:-1,{surface:i<3?'grit':'stone',g:1.05,wet:.10});await wait(.47);}
  silence(.5);await wait(.42);
} });

/* A navigable acoustic map: union of rooms/passages, not a scripted rail.
   A shortest walkable route is used only to make a destination audible through
   the right opening and give recovery hints. The player still turns and walks. */
function acousticMap(rects, zones = []) {
  const inside = (x,z) => rects.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d);
  const clear = (x,z) => inside(x,z) && [[.30,0],[-.30,0],[0,.30],[0,-.30]].every(([a,b])=>inside(x+a,z+b));
  const ray=(ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,spans=[];
    for(const [x0,x1,z0,z1] of rects){let lo=0,hi=1;
      for(const [o,d,min,max] of [[ax,dx,x0,x1],[az,dz,z0,z1]]){if(Math.abs(d)<1e-9){if(o<min||o>max){lo=2;break;}}else{const u=(min-o)/d,v=(max-o)/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));}}
      if(lo<=hi)spans.push([lo,hi]);}
    spans.sort((a,b)=>a[0]-b[0]);let end=0;for(const [lo,hi] of spans){if(lo>end+1e-7)return false;end=Math.max(end,hi);if(end>=1-1e-7)return true;}return false;};
  const sight=(a,b)=>[[0,0],[.30,0],[-.30,0],[0,.30],[0,-.30]].every(([x,z])=>ray(a.x+x,a.z+z,b.x+x,b.z+z));
  const near = (x,z) => {const a=Math.round(x), b=Math.round(z);let best=null,d=99;for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){const r=Math.hypot(x-i,z-j);if(r<d&&clear(i,j)&&sight({x,z},{x:i,z:j})){best={x:i,z:j};d=r;}}return best;};
  // Shared maps often have a main route and several optional landmarks.
  // A single route cache was continually evicted by competing goals. Keep
  // bounded reverse BFS frontiers per destination and lazily cache exact
  // walkable edges; this avoids redoing thousands of visibility tests on A15.
  const fields=new Map(),anchors=new Map(),edges=new Map(),id=(x,z)=>x+','+z;
  function anchor(x,z){
    const key=Math.round(x*2)+','+Math.round(z*2);
    let q=anchors.get(key);
    if(q&&sight({x,z},q)){anchors.delete(key);anchors.set(key,q);return q;}
    q=near(x,z);if(q){anchors.set(key,q);if(anchors.size>32)anchors.delete(anchors.keys().next().value);}
    return q;
  }
  function adjacent(v){
    const k=id(v.x,v.z);if(edges.has(k))return edges.get(k);
    const out=[];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=v.x+dx,z=v.z+dz;if(clear(x,z)&&sight(v,{x,z}))out.push({x,z});
    }
    edges.set(k,out);if(edges.size>5000)edges.delete(edges.keys().next().value);return out;
  }
  function route(goal) {
    if(sight(me,goal))return {x:goal.x,z:goal.z};
    const a=anchor(me.x,me.z),b=anchor(goal.x,goal.z);if(!a||!b)return goal;
    const ak=id(a.x,a.z),bk=id(b.x,b.z);let field=fields.get(bk);
    if(!field){field={next:new Map([[bk,null]]),queue:[b],cursor:0};fields.set(bk,field);}
    else {fields.delete(bk);fields.set(bk,field);}
    if(fields.size>6)fields.delete(fields.keys().next().value);
    // Grow only until the current player anchor is reachable, then reuse
    // the frontier for that destination as movement continues.
    while(!field.next.has(ak)&&field.cursor<field.queue.length){
      const v=field.queue[field.cursor++];
      for(const q of adjacent(v)){const j=id(q.x,q.z);if(!field.next.has(j)){field.next.set(j,v);field.queue.push(q);}}
    }
    if(!field.next.has(ak))return goal;
    const path=[a];let v=a;
    while(v&&id(v.x,v.z)!==bk&&path.length<2500){v=field.next.get(id(v.x,v.z));if(v)path.push(v);}
    // The furthest point in sight. Close to it, never turn back to an earlier one: at a corner that sent you round in circles.
    for(let i=path.length-1;i>=0;i--)if(sight(me,path[i])){if(Math.hypot(path[i].x-me.x,path[i].z-me.z)>.2)return path[i];break;}
    // At a concave turn the nearby visible anchor can be under .65m
    // away while the next BFS tile is behind a wall. Never skip it.
    for(let i=path.length-1;i>=0;i--)if(sight(me,path[i]))return path[i];
    return a;
  }
  function zone(x,z){return zones.find(v=>v.test(x,z))||zones.at(-1);}
  return {rects,zones,inside,clear,sight,route,zone};
}
/* Walk about in a map, heard through the full simulation. It ends by itself when PB.map is put away or changed.
   A sound that must be found from anywhere takes `guide`, and needs no copy of itself in a doorway. */
const spot=(map,more)=>map.spot?.rects===map.rects?map.spot:map.spot={rects:map.rects,zones:map.zones,map,...more};
function into(map){PB.map=map;PB.acoustics?.enter('ground-map',spot(map));return map;}
/* Work the place out before going in, a room at a time between frames, so that the way in never holds the game up. */
async function arrive(name,options={}){if(!PB.acoustics)return false;let done=false;PB.acoustics.ready(name,options).finally(()=>done=true);await until(()=>done);return PB.acoustics.enter(name,options);}
async function prep(map,more){if(!PB.acoustics)return;let done=false;PB.acoustics.ready('ground-map',spot(map,more)).finally(()=>done=true);await until(()=>done);if(map.wider){const w=map.wider();PB.acoustics.also('ground-map',{rects:w.rects,zones:w.zones,map,...more});}}
/* A scene played from one spot, or along a path of its own, still happens in a real room: how it sounds (as for PB.setRoom),
   its walls as [left,right,front,back], and what they are made of. With here, they are set out from where you stand. It lasts until the next PB.setRoom. Everything that makes
   a sound has to be inside, or it is heard through the wall. more.rects and more.zones add places that open off it. */
async function stand(room,walls,more={}){
  const {rects=[],zones=[],here=false,...rest}=more;if(here)walls=walls.map((v,i)=>v+(i<2?me.x:me.z));const key=[room,walls,rects].join(' '),there=PB.acoustics?.place;
  if(there?.key!==key||there.over)await arrive('ground-map',{rects:[walls,...rects],zones:[...zones,{name:'here',test:()=>true,surface:'stone',room,...rest}],brief:room.join(),key});
  PB.setRoom(...room);
}
const around=()=>!!PB.acoustics?.active;
/* ---- the player's own feet. Every step in the game comes through here: a real recording for the
   floor underfoot, left then right, never the same take twice, on the channel that neither speech
   nor the environment slider can push out of hearing. */
const SURFACES=['stone','wet','metal','wood','grit','soft','wrapped'];
const STEP_SETS={}, footTakes=new Map();
for(const surface of SURFACES)for(const [action,count] of [['',10],['_turn',4],['_run',['wet','wrapped'].includes(surface)?10:4]]){
  const stem='st_'+surface+action;
  STEP_SETS[stem]=Array.from({length:count},(_,i)=>stem+i);
}
const FLOORS=[
  [/sluice walkway|catwalk|service grate|gantry|relay deck|conduit|Machine workshop|calibration bay|Maintenance bypass$|Maintenance passage/i,'metal'],
  [/overflow|low service bay|sluice chamber|drainage|water gallery|pump galler|submerged|cistern|lower service passage/i,'wet'],
  [/lined|padded|alcove$|recording booth|duplicate desk|staff passage/i,'soft'],
  [/listening booth|listening post|cart workshop|archive|main hall|registry$|ledger|practice room|lesson|correction office|records station|winch/i,'wood'],
  [/works passage|courtyard|maintenance spur/i,'grit'],
];
const EXACT_FLOORS={'Stone archive':'metal','Safe chamber':'metal','Records alcove':'wood','Old sleeping alcove':'grit','Carved screen alcove':'wood','Maintenance room':'metal'};
const floorOf=z=>z?.surface||EXACT_FLOORS[z?.name]||FLOORS.find(([r])=>r.test(z?.name||''))?.[1]||'stone';
// Each material and movement has its own shuffled deck. Even after a
// doorway or a pivot, finishing the deck never repeats the last contact.
function nextFoot(stem){
  let set=footTakes.get(stem);
  if(!set){set={bag:[],last:null};footTakes.set(stem,set);}
  if(!set.bag.length){
    const a=set.bag=STEP_SETS[stem].slice();
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    if(a[a.length-1]===set.last)[a[0],a[a.length-1]]=[a[a.length-1],a[0]];
  }
  return set.last=set.bag.pop();
}
const waterOnSole=new Map();
const soleSounds=['film','grate'].flatMap(kind=>{
  const stem='sole_'+kind;
  return STEP_SETS[stem]=Array.from({length:6},(_,i)=>stem+i);
});
// Water belongs to the foot which touched it. A single step into a
// puddle wets only one tread. Absorbent ground dries it at once. Track
// contact and game time, independent of reverb, the sky and the menu.
function wetSole(side,surface,turn,source){
  const t=source.startedAt;
  if(surface==='wet'){
    waterOnSole.set(side,{at:t,amount:turn?.69:1});
    return;
  }
  const sole=waterOnSole.get(side);
  if(!sole)return;
  if(surface==='soft'||surface==='wrapped'||surface==='grit'||t-sole.at>=16){
    waterOnSole.delete(side);return;
  }
  const strength=sole.amount*Math.exp(-(t-sole.at)/9);
  sole.amount*=turn?.37:.49;
  if(sole.amount<.17)waterOnSole.delete(side);
  if(strength<.145||!source.g)return;
  fx(nextFoot(surface==='metal'?'sole_grate':'sole_film'),{
    fix:true,mode:'poi',footResidue:true,invariant:true,
    x:source.x,y:source.y,z:source.z,ref:source.ref,wet:source.wet*.65,
    at:t+(turn?.023:.047),g:source.g*strength*(turn?.36:.70),rate:source.rate
  });
}
function footstep(side,{surface='stone',g=1,wet=.2,rate=1,turn=false,run=false,sample=null}={}){
  const stem='st_'+surface+(turn?'_turn':run?'_run':'');
  const test=sample!==null;
  const n=test?STEP_SETS[stem][sample]:nextFoot(stem);
  if(!test)S.steps=(S.steps||0)+1;
  // Heel and toe already occupy the same take. A single source follows
  // the listener and sits below them, separate from the directional lens.
  const reach=(turn?.05:run?.16:.10)*(test?1:rnd(.9,1.09));
  const weight=g*levels.footsteps*1.19*(1-.32*PB.give)*(test?1:rnd(.947,1.046));
  const s=fx(n,{fix:true,mode:'poi',ownFoot:true,invariant:true,
    x:side*(turn?.055:.04)*(test?1:rnd(.90,1.08)),y:-1.5,z:-reach,ref:3.4,wet:Math.min(.49,wet*.89),
    g:weight,rate:clamp(rate,.958,1.045)*(test?1:rnd(.984,1.017))});
  if(!test&&!s.dead)wetSole(side,surface,turn,s);
  return s;
}
PB.footsteps={perform:footstep,sets:STEP_SETS,floor:floorOf};
/* A few steps the story takes for you, so moving on is heard rather than announced.
   beside: someone walking with you, a little out of time and off to one side. */
async function strides(n,{surface='stone',every=.50,g=.95,wet=.2,beside=null}={}){
  for(let i=0;i<n;i++){
    footstep(i%2?1:-1,{surface,g:g*(1-.18*(i===n-1)),wet,run:every<.37});
    if(beside)wait(every*rnd(.36,.48)).then(()=>fx(nextFoot('st_'+surface),{fix:true,mode:'poi',y:-1.4,ref:3,g:.74*g,wet,rate:rnd(1.018,1.054),...beside}),()=>{});
    await wait(every*rnd(.94,1.06));
  }
}
function navigateMap(map,{free=()=>true,speed=3,stepGain=.48,onStep,onZone=()=>{},wall=()=>{}}={}) {
  let foot=1, bump=0, was=null, pendingZone=null, zoneAt=0, zoom=false;
  let pivot=0,nextPivot=.22,travel=0,nextPlant=.055,lastPlant=-Infinity,walking=false,lastMove=-Infinity;
  const loud=Math.sqrt(stepGain/.48);
  function plant(t,floor,level,turn=false){
    lastPlant=t;foot=-foot;
    const surface=floorOf(floor);
    footstep(foot,{surface,g:loud*level,wet:floor?.stepWet??.26,rate:floor?.rate??1,turn});
    onStep?.({surface,turn,t});
  }
  const stop=tick((dt,t)=>{
    if(!free()||S.mode!=='walk'){PB.zoomOn=zoom=walking=false;pivot=travel=0;nextPlant=.055;nextPivot=.22;return;}
    const z=!!held.Z; if(z!==zoom){zoom=z;me_(z?'zin':'zout',.16);if(z)clickRoom(map,S.world?.quiet?.inside);}PB.zoomOn=z;
    const turn=(held.R?1:0)-(held.L?1:0);me.h+=turn*dt*(z?1.1:1.75);
    const here=map.zone(me.x,me.z);
    if(here!==pendingZone){pendingZone=here;zoneAt=t;}
    if(here!==was&&(!was||t-zoneAt>.13)){was=here;S.place=here?.name||'';onZone(here);}
    // Pivot on a planted foot. Short changes of angle are audible once.
    // Pausing to listen or tapping Walk never creates extra heel clicks.
    if(turn&&!held.F&&!z){
      pivot+=Math.abs(turn)*dt*1.75;
      if(pivot>=nextPivot&&t-lastPlant>.24){
        plant(t,here,.91,true);pivot=0;nextPivot=rnd(.85,1.07);
      }
    }else {pivot=0;nextPivot=.22;}
    if(!held.F||z){
      // Settle a long last stride on release. Pushing into a wall and
      // letting go later must never produce another contact.
      if(walking&&!turn&&!z&&travel>nextPlant*.76&&t-lastPlant>.264&&t-lastMove<.127)plant(t,here,.63);
      travel=0;walking=false;nextPlant=.055;return;
    }
    const x=me.x,z0=me.z;
    const dx=Math.sin(me.h)*speed*dt,dz=-Math.cos(me.h)*speed*dt;let moved=false;
    if(map.clear(me.x+dx,me.z+dz)){me.x+=dx;me.z+=dz;moved=true;}
    else {
      let blockedX=dx,blockedZ=dz;
      if(map.clear(me.x+dx,me.z)&&Math.abs(dx)>.001){me.x+=dx;moved=true;blockedX=0;}
      if(map.clear(me.x,me.z+dz)&&Math.abs(dz)>.001){me.z+=dz;moved=true;blockedZ=0;}
      if(t>bump){
        bump=t+.75;const length=Math.hypot(blockedX,blockedZ)||1;
        // Contact belongs to the side of the actual blocked motion, not a
        // generic mono error. The tactile knock remains audible through its
        // own wall, helping the player turn without a map or forced cue.
        fx('bump',{x:me.x+blockedX/length*.72,z:me.z+blockedZ/length*.72,mode:'poi',skipMap:true,g:.39,ref:1.5,wet:here?.stepWet??.12});
        wall();
      }
    }
    // Integrate only successful motion. Sliding along a wall slows the
    // cadence in proportion to the remaining distance. No feet at a dead end.
    if(moved){
      const distance=Math.hypot(me.x-x,me.z-z0);
      if(t-lastMove>.25){travel=0;nextPlant=.055;walking=false;}
      lastMove=t;
      travel+=distance;
      if(travel>=nextPlant && t-lastPlant>=.285){
        const floor=map.zone(me.x,me.z);
        const launch=!walking;
        // Faster movement shortens the time on each foot. Start with
        // one shorter step. Slow along an obstruction by measuring only
        // the distance actually covered. The controls retain their speed.
        const interval=floor?.stepInterval??clamp(.64/Math.sqrt(speed*(floor?.rate??1)),.33,.52);
        const share=clamp(distance/(speed*Math.max(dt,.001)),0,1);
        const level=(launch?.89:1)*(.73+.27*share)*clamp(Math.sqrt(interval/.47),.85,1.04);
        plant(t,floor,level);
        travel=Math.min(.075,travel-nextPlant);
        nextPlant=speed*interval*(launch?.87:1)*(foot<0?1.016:.984)*rnd(.972,1.032);
        walking=true;
      }
    }
  });
  return stop;
}
/* Everyone who walks a round is known by something that isn't his feet, because on a hard floor his feet sound like yours.
   One whistles, one hums, one talks to himself, one has a radio on his belt. The first name is what he does nearly all the
   time, the second what he does now and then. It breaks off when he hears you, so the silence is a warning too. */
const several=(k,n,from=0)=>Array.from({length:n},(_,i)=>k+(i+from));
const MANNERS={
  whistle_f:{say:several('whistle_f',5),gap:[1.2,3.2],g:1.25,ref:6},whistle_g:{say:several('whistle_g',10),gap:[1.2,3.2],g:1.25,ref:6},whistle_h:{say:several('whistle_h',10),gap:[1.2,3.2],g:1.25,ref:6},
  hum_a:{say:several('hum_a',5),gap:[.7,2],g:1.7,ref:4.5},hum_b:{say:several('v_tb_',6,1),gap:[2,4.4],g:1.5,ref:4.5},
  mutter_a:{say:several('v_mt_',7,1),gap:[2.6,5],g:1.15,ref:4.5},mutter_b:{say:several('v_mu_',7,1),gap:[2.6,5],g:1.15,ref:4.5},
  radio_a:{calls:[['v_rc_1','v_ra_1'],['v_rc_2','v_ra_2'],['v_rc_3','v_ra_3'],['v_rc_5','v_ra_5'],['v_rc_7']],gap:[2,4]},
  radio_b:{calls:[['v_rc_1','v_rb_1'],['v_rc_3','v_rb_2'],['v_rc_6','v_rb_1'],['v_rc_5','v_rb_3'],['v_rc_7','v_rb_2']],gap:[2,4]},
  radio_yard:{calls:[['v_rc_4','v_ra_4'],['v_rc_7'],['v_rc_1','v_ra_1']],gap:[2,4]},
  captain:{say:['captain_whistle'],gap:[2.4,4.6],g:1.1,ref:6}
};
const mannerClips=(...names)=>[...new Set(names.flatMap(n=>{const m=MANNERS[n];return m.calls?['radio_open','radio_cut','talk_button0','talk_button1','talk_button2','radio_hiss',...m.calls.flat()]:m.say;}))];
// What each guard has already said, kept for the whole game, so nobody starts his list again in the next place.
const decks=new Map();
// Everybody walking a round just now, and when he was last seen to. Whoever passes between you and a sound dulls it a little (PB.people).
const rounds=new Map();
PB.people=()=>{const t=PB.now(),out=[];for(const [at,seen] of rounds)if(t-seen>1||t<seen)rounds.delete(at);else out.push(at);return out;};
function manner(at,names,{emit=(n,o)=>play(n,{x:at.x,z:at.z,mode:'poi',...o}),reach=26,first=.6}={}){
  const all=[].concat(names).map(n=>MANNERS[n]),other=all.length>1?all.find(m=>m.calls):null,habits=all.filter(m=>m!==other);let clock=null,next=first,current=null,line=[],hiss=null,turns=0;
  const start=Math.floor(rnd(0,3)),out={sounding:false,radio:false};
  const end=(fade=.08)=>{current?.stop?.(fade);hiss?.stop(fade);current=hiss=null;line=[];out.sounding=out.radio=false;};
  out.hush=(seconds=5)=>{end();next=Math.max(next,(clock??0)+seconds);};
  out.stop=()=>end(.3);
  // Say one thing now, whatever was coming next: a radio call the story needs.
  out.radioNow=()=>{end(.25);begin(other||habits[0]);};
  function begin(m){
    const deck=decks.get(m)||{bag:[],last:'',call:Math.floor(rnd(0,3))};decks.set(m,deck);
    if(m.calls){const [asks,answers]=m.calls[(deck.call++)%m.calls.length];line=['radio_open',asks,'radio_cut',...(answers?[pick(['talk_button0','talk_button1','talk_button2']),answers]:[])];out.radio=true;}
    else{   // everything once, in any order, before anything twice
      if(!deck.bag.length)deck.bag=[...m.say].sort(()=>Math.random()-.5);if(deck.bag.length>1&&deck.bag[0]===deck.last)deck.bag.push(deck.bag.shift());deck.last=deck.bag.shift();line=[deck.last];}
    out.of=m;speakNext();
  }
  function speakNext(){
    const n=line.shift();if(!n){hiss?.stop(.1);hiss=null;current=null;out.sounding=out.radio=false;next=clock+rnd(...out.of.gap);return;}
    const spoken=n.startsWith('v_'),from=n.startsWith('v_rc_'),m=out.of;
    current=emit(n,{y:from||n.startsWith('radio')||n.startsWith('talk')?-.45:.1,g:from?1.35:m.g||1.2,ref:m.ref||4.5,wet:.22,facing:from?undefined:at,...(spoken?{voiceLane:'ambient',radio:from}:{})});
    if(from&&!hiss)hiss=play('radio_hiss',{x:at.x,z:at.z,y:-.45,g:.5,ref:3.5,wet:.15,mode:'poi',loop:true});
    out.sounding=true;
  }
  out.tick=(t,hold=false)=>{   // any clock will do, so a chapter that stops its own while it explains something stops this too
    rounds.set(at,PB.now());if(clock===null)next+=t;clock=t;
    for(const s of [current,hiss])if(s&&!s.dead){s.x=at.x;s.z=at.z;}
    const said=activeSpeech().some(v=>v.voiceLane==='script');
    // Somebody in the story has begun: he drops his voice, and leaves the rest of a radio call unsaid.
    if(current&&!current.dead&&said!==!!current.low){current.full??=current.g;current.low=said;current.fade(current.full*(said?1-.55*PB.giving():1),said?.25:.6);}
    if(current){if(current.dead||!(current.dur>0)){if(said)line=line.filter(n=>n==='radio_cut');speakNext();}return;}
    if(hold||t<next||Math.hypot(at.x-me.x,at.z-me.z)>reach)return;
    // One thing at a time: he starts nothing while somebody in the story is speaking to you.
    if(said){next=t+.7;return;}
    // Mostly a tune. Talking to himself is one turn in three, and the radio one in seven.
    turns++;const talk=habits.filter(m=>m.say[0].startsWith('v_')),tune=habits.filter(m=>!talk.includes(m));
    begin(other&&(turns+start)%7===3?other:tune.length&&talk.length?pick(turns%3===2?talk:tune):habits[turns%habits.length]);
  };
  return out;
}
/* A cue that means the same thing every time: you've reached the person you were following. It is something they do, not
   a jingle: Finn's tin snaps shut, the coin in it stops, and his hand finds your sleeve. */
function reached(at={x:0,z:-.8}){
  fx('tin_close',{...at,y:-.5,g:1.25,ref:3,wet:.12,mode:'poi',priority:'critical'});
  wait(.24).then(()=>fx('shaun_hand',{fix:true,x:.22,y:-.35,z:-.3,g:.95,wet:.04}),()=>{});
}
/* Quiet ground: the thing this game is about. Somebody is listening. Your steps
   are hidden while something louder is sounding, and a thrown stone moves the
   listener. Works on any map you can walk freely.
     posts   where the listener walks to and fro, each in sight of the next
     cover   {sound,x,z,on,off,g} the noise that hides you
     low     a deep sound under it: a hiss alone cannot hide a footstep, which is mostly below 500 Hz
     gallery {x,z,r} a round room whose wall carries sound: by the wall you hear him beside you, and he hears you
     inside  where it matters; back is where you are taken if you are caught
     feet, tell, turns   what he sounds like walking, standing still, and turning to listen */
// A person turns; they don't snap round. Headings are 0 for north, clockwise, like the player's.
function turnTo(who,want,dt,rate=5){const d=Math.atan2(Math.sin(want-who.facing),Math.cos(want-who.facing));who.facing+=clamp(d,-rate*dt,rate*dt);}
function quietGround(map,{posts,cover,inside,back,free=()=>true,hearing=11,gallery=null,stoneLine='nr_cover_stone',voice={who:['nr_watch_listen','nr_watch_there'],calm:'nr_watch_reset'},
  feet=BOOTS,tell=['warden_keys0','warden_keys1','warden_keys2'],turns='warden_turn',manners=null,deaf=false}){
  const w=S.world,at={x:posts[0].x,z:posts[0].z,facing:0};let own=null;
  let post=1%posts.length,pause=0,stepIn=.4,keys=now()+2,target=null,until_=0,react=0;
  let covered=false,nextChange=cover?now()+1.2:Infinity,roar=null,under=null,coverEnds=0,hidden=0;
  let wary=0,heardAt=-99,stone=null,throwAt=0,busy=false,falls=0,closed=false,loose=0,looseAt=-99;
  const q=w.quiet={reach:hearing,masked:!!cover,covered:false,inside:false,looking:false,guard:at,throws:0,heard:0,falls:0};
  Object.defineProperty(q,'voice',{value:null,writable:true});   // a live sound, so not part of the state that is written out
  const span=v=>Array.isArray(v)?rnd(...v):v;
  const near=(b,a=me)=>Math.hypot(a.x-b.x,a.z-b.z);
  const speak=(id,g=1.7)=>{const s=bark(id,{x:at.x,z:at.z,g,ref:7,wet:.2,priority:'critical',facing:at});q.voice=s;return s;};
  // A whispering gallery. Sound clings to the curve, so two people by the wall are side by side wherever they stand.
  const atWall=p=>gallery&&Math.hypot(p.x-gallery.x,p.z-gallery.z)>gallery.r-3.2,carried=()=>!!(atWall(me)&&atWall(at));
  const his=(n,o)=>{const s=fx(n,{x:at.x,z:at.z,mode:'poi',...o});
    if(carried()){const a=Math.atan2(me.x-gallery.x,me.z-gallery.z);let d=Math.atan2(at.x-gallery.x,at.z-gallery.z)-a;d=Math.atan2(Math.sin(d),Math.cos(d));
      if(Math.abs(d)*gallery.r>4){const b=a+Math.sign(d)*1.7/gallery.r;fx(n,{x:gallery.x+Math.sin(b)*gallery.r,z:gallery.z+Math.cos(b)*gallery.r,mode:'poi',...o,g:o.g*.85,ref:3,wet:.45,skipMap:true});}}
    return s;};
  const turn=(g=.85)=>fx(turns,{x:at.x,z:at.z,y:-.4,g,ref:5.8,wet:.2,mode:'poi'});
  if(manners)own=manner(at,manners,{emit:his});q.manner=()=>own;
  const stop=tick((dt,t)=>{
    if(busy)return;
    own?.tick(t);
    // The covering noise. It winds down with a clank, and the last half second still hides you.
    if(t>=nextChange&&(covered||!q.explaining)){   // it starts nothing while the place is being explained
      if(!covered){covered=true;roar=play(cover.sound,{x:cover.x,z:cover.z,y:cover.y||0,g:cover.g||1.6,ref:cover.ref||9,wet:.24,loop:true,mode:'poi',priority:'critical',guide:true,skipMap:true});if(cover.low)under=play(cover.low,{x:cover.x,z:cover.z,g:(cover.g||1.6)*.8,ref:cover.ref||9,wet:.24,loop:true,mode:'poi',priority:'critical',guide:true,skipMap:true});nextChange=t+span(cover.on)*soft();}
      else if(!coverEnds){coverEnds=t+.62;roar?.stop(.5);under?.stop(.5);fx(cover.end||'pipe_close',{x:cover.x,z:cover.z,g:1.35,ref:9,wet:.2,mode:'poi',skipMap:true,priority:'critical',invariant:true});}
    }
    if(coverEnds&&t>=coverEnds){covered=false;coverEnds=0;roar=null;nextChange=t+span(cover.off);}
    if(roar&&coverEnds===0&&roar.dead)roar=null;
    // The listener. Standing still, he makes no sound but his keys.
    let moved=0;
    const go=(p,v)=>{const dx=p.x-at.x,dz=p.z-at.z,d=Math.hypot(dx,dz);if(d<.15)return true;const k=Math.min(d,v*dt)/d;at.x+=dx*k;at.z+=dz*k;moved=v*dt;return false;};
    const look=target||posts[post];if(Math.hypot(look.x-at.x,look.z-at.z)>.3&&!(pause>t&&!target))turnTo(at,Math.atan2(look.x-at.x,at.z-look.z),dt);
    if(stone&&t>=stone.at){target=stone.to;until_=t+6.2*soft();fx('lw_throw',{...stone.to,y:-1.2,g:1.35,ref:9,wet:.35,mode:'poi',skipMap:true});stone=null;react=t+.3;own?.hush(5.5);wary=0;loose=0;q.suspect=false;}   // he has something better to look at than you
    if(react&&t>=react){react=0;turn();}
    if(target&&!react){
      if(t>until_){target=null;turn(.6);if(q.heard&&near(at)<16&&!activeSpeech().length&&!q.calmed){q.calmed=true;speak(voice.calm,1.3);}}
      else go(target,2.5);
    }else if(!target&&!react){
      if(t<pause);else if(go(posts[post],1.15)){pause=t+rnd(1.1,2.4);post=(post+1)%posts.length;}
    }
    if(q.voice&&!q.voice.dead){q.voice.x=at.x;q.voice.z=at.z;}
    stepIn-=moved;
    if(moved&&stepIn<=0){stepIn=rnd(.72,.80);his(pick(feet),{y:-1.3,g:target?1.05:.82,ref:4.6,wet:.24,rate:rnd(.98,1.02)});}
    if(t>keys){keys=t+(manners?rnd(7,12):rnd(2.4,4.1));his(pick(tell),{y:-.35,g:.5,ref:4.2,wet:.2});}
    if(wary&&t-heardAt>5.5)wary=0;
    if(hidden&&t>hidden){hidden=0;me_('heart',.3);}
    Object.assign(q,{covered:covered||t<hidden||!!stone||!!target&&!q.suspect||deaf&&!wary&&!!own?.sounding,inside:inside(me.x,me.z),looking:!!target,wary});
    if(!target)q.suspect=false;
  });
  // Called for every footfall. Two uncovered steps in his hearing make him ask; carrying on gives you away.
  async function step(){
    if(busy||closed||!free()||!inside(me.x,me.z)||q.covered)return;
    // He hears by the same sums you do: the way your step really travels to him, and what a corner or a wall takes from it.
    const path=!gallery&&PB.acoustics?.world?.path({x:me.x,z:me.z},{x:at.x,z:at.z});
    const d=path?path.d:near(at),reach=hearing*(carried()?2.3:path?Math.pow(10,-path.occ*30/40):map.sight(me,at)?1:.55)*(1-.5*Math.min(1,PB.acoustics?.rainAt(at.x,at.z)||0));   // steady rain on his head halves how far he hears
    if(d>reach)return;
    // Shuffling round on the spot is not walking. Only steps close together add up.
    const t=now();if(t-looseAt>2.2)loose=0;looseAt=t;loose++;
    if(!wary){
      if(loose<3)return;
      loose=0;wary=1;heardAt=t;q.heard++;q.suspect=true;target={x:at.x+(me.x-at.x)*.25,z:at.z+(me.z-at.z)*.25};until_=t+4.6*soft();react=t+.2;own?.hush(7);
      me_('catch_breath',.35);speak(voice.who[q.heard%voice.who.length]);releaseLatch('F');
      if(!coached('stone'))wait(3.1).then(()=>{if(!closed&&!busy&&S.world===w&&!coached('stone')){const v=bark(stoneLine);if(v.dur>0)coach('stone');}},()=>{});
      return;
    }
    if(t-heardAt<1.0*soft()||loose<2)return;
    loose=0;wary=0;busy=true;own?.hush(3);q.falls=++falls;S.falls++;clearInput();mode('none');roar?.stop(.2);under?.stop(.2);roar=under=null;covered=false;coverEnds=0;
    fx(pick(['grab','slap0']),{fix:true,x:0,z:-.6,g:.9});me_('bump',.6);PB.tone(420,.12);await wait(1.0);
    put(back.x,back.z,back.h||0);Object.assign(at,posts[0]);post=1%posts.length;target=null;q.suspect=false;
    PB.tone(20000,.9);await wait(.5);
    // The words come back on the second and every other time after that, not every time.
    if(falls%2===0&&S.aid&&!closed)await say(S.aid);
    nextChange=cover?now()+.6:Infinity;hidden=0;busy=false;if(!closed)mode('walk');
  }
  // One control: face a direction and throw. It lands where that direction is clear.
  function toss(){
    const t=now();if(busy||closed||stone||t<throwAt)return false;
    throwAt=t+.8;let r=2;while(r<11&&map.clear(me.x+Math.sin(me.h)*(r+.5),me.z-Math.cos(me.h)*(r+.5)))r+=.5;
    q.throws++;coach('stone');
    fx('bolt_toss',{fix:true,x:0,y:-.1,z:-.8,mode:'poi',g:.5,wet:.1});
    stone={at:t+.28+r*.035,to:{x:me.x+Math.sin(me.h)*r,z:me.z-Math.cos(me.h)*r}};
    return true;
  }
  // Cover you made yourself. He goes to where it came from.
  const hide=(seconds,place)=>{hidden=now()+seconds*soft();wary=0;q.covered=true;if(place){target={...place};until_=now()+seconds*.8;react=now()+.7;q.suspect=false;}};
  return {step,toss,hide,state:q,stop(){closed=true;stop();own?.stop();roar?.stop(.4);under?.stop(.4);w.quiet=null;}};
}
/* One room to cross with someone listening in it. Stones and cover, no lines but the first hint.
   hint: null says nothing at all, for later in the story; aid is then what Repeat and a second failure give. */
async function quietCrossing({rects,zones,start,goal,sound,every=4.4,soundGain=1.15,posts,cover,inside,back=start,hint,aid='nr_cover_stone',radius=2.1,speed=2.9,hearing=11,gallery=null,world=!gallery,rain=0,...who}){
  const map=acousticMap(rects,zones),w=S.world,before=w.phase,part=w.part,said=S.aid;let free=true;w.part='a';if(world)await prep(map,{rain,map:undefined});
  put(start.x,start.z,start.h||0);PB.map=map;w.phase='quiet';w.near=null;PB.setRoom(...map.zone(me.x,me.z).room);if(world)PB.acoustics?.enter('ground-map',spot(map));
  const quiet=quietGround(map,{posts,cover,inside,back,free:()=>free,hearing,gallery,...who});
  const walk=navigateMap(map,{free:()=>free,speed,stepGain:.34,onZone:z=>{w.area=z.name;PB.setRoom(...z.room);},onStep:({turn})=>{if(!turn)quiet.step();}});
  if(hint!==null&&!L[hint])hint='nr_cover_stone';
  // Time to hear the place and whoever is in it before anybody explains it.
  await wait(hint?6:1.6);S.aid=hint||aid;
  // And nobody explains it over the pump: they let it stop, and its ring die away.
  if(hint){const q=w.quiet;q.explaining=true;if(cover){let still=0;const most=now()+14;await until(()=>{if(q.covered)still=0;else still||=now();return still&&now()-still>.8||now()>most;});}await say(hint);q.explaining=false;}
  setConfirmGoal(goal,radius,'da_near');mode('walk');
  S.replayAction=()=>{const p=map.route(goal),a=rel(p.x,p.z).a;bark(Math.abs(a)<.45?'hf':Math.abs(a)>2.2?'hb':a<0?'hl':'hr');};
  const call=callingFrom(map,goal,sound,every,{g:soundGain,after:.5});
  try{await until(()=>{if(confirmArrival(goal,radius,map,'da_near'))return true;if(take('I'))quiet.toss();return false;});}
  finally{free=false;call();quiet.stop();walk();S.replayAction=null;S.goal=null;S.nav=null;PB.map=null;mode('none');put(0,0,0);if(world)PB.acoustics?.leave();w.phase=before;w.part=part;S.aid=said;}
}
/* Something that can be said while you are already walking about: first the place, then the voice. If you have moved on it isn't said. */
function later(id,seconds,pos){
  const w=S.world,scene=S.scene;let due=now()+seconds,tries=0,phase=null;
  const off=tick((dt,t)=>{
    if(S.world!==w||S.scene!==scene||tries>40){off();return;}
    if(S.mode==='walk')phase??=w.phase;
    // Whoever it was about has been met by now, or the place has moved on.
    if(t<due||S.mode!=='walk'||w.phase!==phase||PB.focus>.15||w.near||w.quiet)return;
    due=t+.8;tries++;const v=bark(id,pos);if(v.dur>0)off();
  });
}
/* A plain walk to something you can hear, with nobody talking. */
async function walkTo({rects,zones,start,goal,sound,every=4,soundGain=1.1,radius=1.8,speed=2.9,world=true}){
  const map=acousticMap(rects,zones),w=S.world;let free=true;if(world)await prep(map,{map:undefined});
  put(start.x,start.z,start.h||0);PB.map=map;PB.setRoom(...map.zone(me.x,me.z).room);if(world)PB.acoustics?.enter('ground-map',spot(map));
  const walk=navigateMap(map,{free:()=>free,speed,stepGain:.4,onZone:z=>{w.area=z.name;PB.setRoom(...z.room);}});
  setConfirmGoal(goal,radius,'da_near');mode('walk');
  S.replayAction=()=>{const p=map.route(goal),a=rel(p.x,p.z).a;bark(Math.abs(a)<.45?'hf':Math.abs(a)>2.2?'hb':a<0?'hl':'hr');};
  const call=callingFrom(map,goal,sound,every,{g:soundGain,after:.3});let ask=now()+16;
  try{await until(()=>{if(confirmArrival(goal,radius,map,'da_near'))return true;if(now()>ask){ask=now()+16;S.replayAction();}return false;});}
  finally{free=false;call();walk();S.replayAction=null;S.goal=S.nav=null;PB.map=null;mode('none');put(0,0,0);if(world)PB.acoustics?.leave();}
}
/* A heavy door with someone on the other side. Hold to push it. The hinges can be heard, so push while something louder
   covers them. As it opens you hear the room beyond arrive round its edge, which is the only thing that says how far it is.
   near and far are {room,surface,wall}; far also takes deep, how many metres it goes back. cover is {sound,g,x,z,on,off},
   or {sound,ring,every} for a bell, which covers for `ring` seconds each time. beyond is what you will hear in there. */
registerMode('ease-door',[['F','Hold to move']],{space:'F',ArrowUp:'F'});
const HINGES=['creak','lw_creak','grab','slap0','doorc','door_sill','heart','catch_breath','bump','warden_turn','warden_keys0','warden_keys1','warden_keys2',...V('nr_watch_listen','nr_watch_there','nr_watch_reset','nr_door_hinge','nr_door_ease')];
async function easeDoor({near,far,posts,cover,beyond,hint=null,aid='nr_door_hinge',push=.19,mat='metal',voice={who:['nr_watch_listen','nr_watch_there'],calm:'nr_watch_reset'},feet=BOOTS,manners=null}){
  const w=S.world,before=w.phase,part=w.part,area=w.area,told=S.aid,at={x:posts[0].x,z:posts[0].z,facing:0};
  w.part='a';w.phase='door';w.near=null;put(0,0,0);PB.map=null;PB.setRoom(...near.room);
  const real=!!await arrive('ground-door',{near,far,mat}),edge={x:0,y:-.2,z:-1.25,mode:'poi',skipMap:true};
  const d=w.door={open:0,covered:false,left:0,wary:false,falls:0};let shown=-1,noise=0,strain=0,busy=false,done=false,post=1%posts.length,pause=0,stepIn=.4,keys=now()+2,wary=0,calm=0,ring=now()+(cover.every?.9:1.4),over=0,roar=null,said=null;
  const span=v=>Array.isArray(v)?rnd(...v):v,shut=()=>real?0:.8*(1-Math.min(1,d.open*1.6));
  const there=beyond?play(beyond.sound,{x:beyond.x,z:beyond.z,y:beyond.y||0,g:beyond.g??1,ref:beyond.ref||4,wet:.3,loop:!!PB.loops[beyond.sound],mode:'poi',skipMap:true,occ:shut()}):null;
  const his=(n,o)=>fx(n,{x:at.x,z:at.z,mode:'poi',skipMap:true,occ:shut(),...o});
  const speak=id=>{own?.hush(6);said=bark(id,{x:at.x,z:at.z,g:1.8,ref:6,wet:.2,priority:'critical',facing:at});};
  const own=manners?manner(at,manners,{emit:(n,o)=>play(n,{x:at.x,z:at.z,mode:'poi',skipMap:true,occ:shut(),...o})}):null;
  const slam=async()=>{
    busy=true;d.falls++;S.falls++;clearInput();mode('none');fx('doorc',{...edge,g:1.5});fx('slap0',{fix:true,x:0,z:-.6,g:.7});me_('bump',.5);
    d.open=0;PB.acoustics?.door('way',0,.12);await wait(1.7);noise=strain=0;wary=0;d.wary=false;Object.assign(at,posts[0]);post=1%posts.length;
    if(d.falls%2===0&&!done)await say(aid);busy=false;if(!done)mode('ease-door');
  };
  const off=tick((dt,t)=>{
    if(busy)return;
    own?.tick(t);
    if(t>=ring&&(roar||PB.focus<.3)){   // nothing starts to cover the hinges while someone is speaking
      if(cover.every){fx(cover.sound,{x:cover.x||0,z:cover.z,y:cover.y||0,g:cover.g||1.5,ref:cover.ref||9,wet:.4,mode:'poi',skipMap:true,priority:'critical',invariant:true});over=t+cover.ring;ring=t+span(cover.every);}
      else if(!roar){over=t+span(cover.on);ring=over;roar=play(cover.sound,{x:cover.x||0,z:cover.z,g:cover.g||1.6,ref:cover.ref||8,wet:.24,loop:true,mode:'poi',priority:'critical',skipMap:true});}
      else{roar.stop(.35);roar=null;fx('pipe_close',{x:cover.x||0,z:cover.z,g:1.2,ref:8,wet:.2,mode:'poi',skipMap:true});ring=t+span(cover.off);}
    }
    d.covered=t<over;d.left=Math.max(0,over-t);
    // He walks his round. Once he has heard the hinge he comes to the door and listens there.
    const to=wary?{x:0,z:-3.4}:posts[post],dx=to.x-at.x,dz=to.z-at.z,l=Math.hypot(dx,dz);
    if(l>.2&&(wary||t>pause)){const v=Math.min(l,(wary?2:1.15)*dt);at.x+=dx/l*v;at.z+=dz/l*v;turnTo(at,Math.atan2(dx,-dz),dt);stepIn-=v;if(stepIn<=0){stepIn=rnd(.72,.8);his(pick(feet),{y:-1.3,g:wary?1.05:.85,ref:4.6,wet:.24});}}
    else if(!wary&&t>pause){pause=t+rnd(1.1,2.4);post=(post+1)%posts.length;}
    else if(wary)turnTo(at,Math.PI,dt);
    if(t>keys){keys=t+(manners?rnd(7,12):rnd(2.4,4.1));his(pick(['warden_keys0','warden_keys1','warden_keys2']),{y:-.35,g:.5,ref:4.2,wet:.2});}
    if(said&&!said.dead){said.x=at.x;said.z=at.z;}
    if(wary&&t>calm){wary=0;d.wary=false;noise=0;his('warden_turn',{y:-.4,g:.7,ref:5.8});}
    const pushing=S.mode==='ease-door'&&held.F&&!done;
    if(pushing){
      d.open=Math.min(1,d.open+push*dt);
      if((strain-=dt)<=0){strain=rnd(.42,.62);fx(pick(['creak','lw_creak']),{...edge,x:.45,g:d.covered?.34:.62,ref:2.6,wet:.2,rate:rnd(.72,.86)+d.open*.22});}
      if(!d.covered){noise+=dt;
        if(wary&&t-wary>1*soft()&&noise>.35*soft()){slam();return;}
        if(!wary&&noise>.6*soft()){noise=0;wary=t;d.wary=true;calm=t+4.6*soft();his('warden_turn',{y:-.4,g:1,ref:5.8});me_('catch_breath',.35);speak(voice.who[d.falls%voice.who.length]);releaseLatch('F');}}
    }else{strain=0;noise=wary?0:Math.max(0,noise-dt*.35);}
    if(Math.abs(d.open-shown)>.015){shown=d.open;if(real)PB.acoustics?.door('way',d.open,.08);else if(there)there.occ=shut();}
    if(d.open>=1&&!done)done=true;
  });
  S.aid=hint||aid;
  try{await wait(hint?4.5:1.1);if(hint)await say(hint);mode('ease-door');await until(()=>done);
    mode('none');fx('door_sill',{fix:true,x:-.1,y:-1.4,z:-.5,g:.5,wet:.2,mode:'poi'});await wait(.7);}
  finally{done=true;off();own?.stop();roar?.stop(.4);there?.stop(.6);mode('none');PB.acoustics?.leave();w.door=null;S.aid=told;w.phase=before;w.part=part;w.area=area;put(0,0,0);}
}
/* A road with patrols on it, and only your ears to cross it by. Two lanes, one each way, with a grating to stand on between
   them. The floor says where you are: stone, road, iron, road, stone. Let one go past, listen for the next, then walk. */
registerMode('road',[['F','Forward'],['B','Back']],{space:'F',ArrowUp:'F',ArrowDown:'B'});
const ROAD=['quad','quad_hard','quad_slide0','quad_slide1','slap0','catch_breath','heart','bump','cloth','lw_market',...V('nr_road_wait','nr_road_middle')];
const ROADWAY={start:0,near:-3.2,middle:-5.3,far:-7.4,end:-10.2,half:1.35,long:2.4};
async function crossRoad({beyond='lw_market',room=[.35,.05,8000,.012],speed=2.2,hint='nr_road_wait',beside=false}={}){
  const w=S.world={part:'a',phase:'road',area:'Patrol road',near:null},q=w.road={cars:[],falls:0,z:0,safe:0};
  put(0,0,0);PB.map=null;PB.setRoom(...room);S.area='Patrol road';await arrive('ground-road',{});
  const ahead=play(beyond,{x:0,z:-30,g:.55,ref:9,wet:.05,loop:true,skipMap:true});
  const lanes=[{z:ROADWAY.near,way:-1,next:now()+.4},{z:ROADWAY.far,way:1,next:now()+2.6}];
  let busy=false,done=false,step=0,foot=1,twin=false,his=-.3,hisStep=0,hisFoot=1;   // his: how far someone at your side has walked
  const floor=z=>z>ROADWAY.near+1.9||z<ROADWAY.far-1.9?'stone':Math.abs(z-ROADWAY.middle)<.75?'metal':'grit';
  const safe=z=>z>ROADWAY.near+ROADWAY.half?0:Math.abs(z-ROADWAY.middle)<.75?ROADWAY.middle:null;
  const knocked=async car=>{
    busy=true;q.falls++;S.falls++;clearInput();mode('none');
    fx(pick(['quad_slide0','quad_slide1']),{x:car.way*3,z:car.z,g:1.3,ref:5,mode:'poi',skipMap:true});fx('slap0',{fix:true,x:0,z:-.5,g:.9});me_('catch_breath',.5);
    me.z=q.z=q.safe;await wait(1.5);if(!done&&q.falls%2===0)await say('nr_road_middle');busy=false;if(!done)mode('road');
  };
  const off=tick((dt,t)=>{
    for(const l of lanes)if(t>l.next&&!done){
      // Now and then a second one follows close behind the first.
      const v=rnd(12,14.5)/soft();twin=!twin&&Math.random()<.3;l.next=t+(twin?1.25:rnd(3.6,6.6)*soft());
      const src=play(pick(['quad','quad_hard']),{x:-l.way*58,z:l.z,y:-.7,g:1.9,ref:3.2,wet:.08,loop:true,mode:'poi',skipMap:true,rate:rnd(.88,1.12),priority:'critical'});
      q.cars.push({x:-l.way*58,z:l.z,way:l.way,v,src});}
    for(const c of [...q.cars]){c.x+=c.way*c.v*dt;c.src.x=c.x;if(c.x*c.way>62){c.src.stop(.3);q.cars.splice(q.cars.indexOf(c),1);}}
    if(busy||done)return;
    const go=S.mode==='road'?(held.F?1:held.B?-1:0):0;
    if(go){const z=Math.min(0,me.z-go*speed*dt),d=Math.abs(z-me.z);me.z=q.z=z;step-=d;
      if(step<=0&&d){step=.74;footstep(foot,{surface:floor(z),g:.95,wet:.05});foot=-foot;}}
    else step=Math.min(step,.2);
    if(beside){const to=me.z-.5,d=Math.min(1.12*speed*dt,Math.abs(to-his));his+=Math.sign(to-his)*d;hisStep-=d;
      if(hisStep<=0&&d>.001){hisStep=rnd(.76,.86);hisFoot=-hisFoot;fx('step'+Math.floor(rnd(0,5)),{x:-.85+hisFoot*.1,z:his,y:-1.4,g:.55,ref:3.3,wet:.05,mode:'poi',skipMap:true});}}
    const s=safe(me.z);if(s!==null)q.safe=s;
    const hit=q.cars.find(c=>Math.abs(c.z-me.z)<ROADWAY.half&&Math.abs(c.x-me.x)<ROADWAY.long);if(hit){knocked(hit);return;}
    if(me.z<=ROADWAY.end)done=true;
  });
  S.aid='nr_road_wait';
  try{await wait(6);if(hint)await say(hint);mode('road');await until(()=>done);mode('none');await wait(.6);}
  finally{done=true;off();for(const c of q.cars)c.src.stop(.9);ahead.stop(.8);mode('none');PB.acoustics?.leave();S.aid=S.area=S.world=null;put(0,0,0);}
}
/* Three shut doors. Hold a direction to ease that one open and hear what is behind it; let go and it swings to. The same drip
   falls in all three, so what differs is the room: one is a cupboard, one is large with somebody breathing in it, and one is
   large and empty. Open that one all the way. */
registerMode('doors',[['L','Left door'],['F','Middle door'],['R','Right door']],{ArrowLeft:'L',ArrowUp:'F',ArrowRight:'R'});
const DOORWAYS=['ns_pipe_drip','creak','lw_creak','doorc','door_sill','slap0','bump','catch_breath','heart','drip0','drip1','lw_drip',...V('nr_three_doors','nr_three_again')];
async function threeDoors({room=[.5,.3,2300,.012],surface='stone',big=[5,.6,2400,.05],small=[.26,.16,1800,.008],someone='husk',stir='uh3',mat='wood',hint=null,aid='nr_three_again',drips=['drip0','drip1']}={}){
  const w=S.world,before=w.phase,part=w.part,roles=['big','small','someone'].sort(()=>Math.random()-.5),keys=['L','F','R'],told=S.aid,area=w.area,placed=S.area;
  const beds=[...PB.srcs].filter(s=>s.loop&&!s.air&&!s.stopping&&(s.mode==='bed'||s.mode==='world')).map(s=>[s,s.g]);for(const [s,g] of beds)s.fade(g*.08,.6);   // Quiet enough to hear a drip
  w.part='a';w.phase='doors';w.near=null;w.area=S.area='Three doors';put(0,0,0);PB.map=null;PB.setRoom(...room);
  const spec=roles.map(k=>k==='small'?{room:small,deep:1.5,wide:1.4}:{room:big,deep:15,wide:11});
  const real=!!await arrive('ground-doors',{room,surface,mat,behind:spec});
  const at=(i,d)=>i===1?{x:.3,z:-1.5-d}:{x:(i?1:-1)*(1.5+d),z:.35},q=w.doors={open:[0,0,0],right:keys[roles.indexOf('big')],falls:0,roles};
  const poi={mode:'poi',skipMap:true};let busy=false,done=false,shown=[0,0,0],strain=0,drop=now()+.6;
  const shut=i=>real?0:.86*(1-Math.min(1,q.open[i]*1.5));
  const who=roles.indexOf('someone'),him=play(someone,{...at(who,3.4),...poi,y:-.2,g:1.1,ref:2.6,wet:.3,loop:true,occ:shut(who)});
  const slam=async i=>{busy=true;clearInput();mode('none');
    if(roles[i]==='small'){me_('bump',.7);await wait(.5);fx('doorc',{...at(i,-.2),...poi,g:.8});}
    else{q.falls++;S.falls++;if(L[stir])bark(stir,{...at(i,2.2),g:1.7,ref:5,wet:.25,priority:'critical'});me_('catch_breath',.4);await wait(.35);fx('doorc',{...at(i,-.2),...poi,g:1.5});fx('slap0',{...at(i,0),...poi,g:.8});}
    q.open[i]=0;await wait(1.5);if(!done&&(q.falls+(roles[i]==='small'))%2===0)await say(aid);busy=false;if(!done)mode('doors');};
  const off=tick((dt,t)=>{
    if(t>drop){drop=t+rnd(.95,1.3);const n=pick(drips);roles.forEach((k,i)=>{if(q.open[i]>.04)fx(n,{...at(i,k==='small'?.7:3.4),...poi,y:-1.2,g:k==='small'?1.7:3.6,ref:3,wet:.4,occ:shut(i),invariant:true});});}
    keys.forEach((k,i)=>{
      const pull=!busy&&!done&&S.mode==='doors'&&held[k]&&!keys.some((o,j)=>j<i&&held[o]);
      if(pull){// It eases to a crack and stays there long enough to listen. Keep holding and it goes all the way.
        const waits=q.open[i]>=.5&&q.open[i]<.52;q.open[i]=Math.min(1,q.open[i]+dt*(waits?.0075:q.open[i]<.5?.55:.62));
        if(!waits&&(strain-=dt)<=0){strain=rnd(.5,.75);fx(pick(['creak','lw_creak']),{...at(i,-.2),...poi,g:.3,ref:2.4,wet:.2,rate:rnd(.8,.95)+q.open[i]*.2});}
        if(q.open[i]>=1){if(roles[i]==='big')done=true;else slam(i);}}
      else if(!busy&&!done&&q.open[i]>0){q.open[i]=Math.max(0,q.open[i]-dt*1.3);if(!q.open[i])fx('door_sill',{...at(i,-.2),...poi,g:.35,wet:.2});}
      if(Math.abs(q.open[i]-shown[i])>.015||!q.open[i]&&shown[i]){shown[i]=q.open[i];if(real)PB.acoustics?.door('d'+i,q.open[i],.06);else if(i===who)him.occ=shut(i);}
    });
  });
  S.aid=hint||aid;
  try{await wait(.9);if(hint)await say(hint);mode('doors');await until(()=>done);mode('none');await wait(1.1);}
  finally{done=true;off();him.stop(.5);mode('none');PB.acoustics?.leave();w.doors=null;S.aid=told;w.phase=before;w.part=part;w.area=area;S.area=placed;for(const [s,g] of beds)if(!s.dead&&!s.stopping)s.fade(g,.8);put(0,0,0);}
}
PB.threeDoors=threeDoors;PB.easeDoor=easeDoor;PB.crossRoad=crossRoad;PB.roadway=ROADWAY;PB.hinges=HINGES;   // for tests/door.cjs, tests/doors.cjs and tests/road.cjs
/* A place you are looking for gives itself away now and then: at the thing itself
   when nothing is in the way, otherwise at the opening that leads to it. */
function callingFrom(map,goal,sound,every,opts={}){
  let next=now()+(opts.after??.4);S.goalCall={name:sound,rate:1,loop:!!PB.loops[sound]};
  return tick((dt,t)=>{
    const p=map.route(goal);S.nav={...p,final:{x:goal.x,z:goal.z}};
    if(t<next||S.mode!=='walk'||PB.focus>.2)return;
    next=t+every*rnd(.92,1.1);const open=map.sight(me,goal);
    fx(sound,{x:p.x,z:p.z,ref:5,wet:.25,mode:'poi',skipMap:true,g:(opts.g||1)*(open?1:.72)});
  });
}
/* The same actual sound travels through the wall and the visible exit.
   Guide level crossfades apparent paths without rewriting the physical
   object's gain, restarting its material rhythm or inventing new attacks. */
function routeCue(map,goal,source,extra={}) {
  let proxy=null,next=0,closed=false;
  // In the acoustic world the source is already heard through the doorways.
  if(PB.acoustics?.active){
    const off=tick((dt,t)=>{if(t<next)return;next=t+.16;S.nav={...map.route(goal),final:{x:goal.x,z:goal.z}};if(source){source.guided=clamp(levels?.guide??1,0,1);if(PB.acoustics.place?.map)source.guide=true;}});
    return ()=>{if(closed)return;closed=true;off();if(source)source.guided=0;S.nav=null;};
  }
  const name=extra.name||source?.n||'fountain';
  S.goalCall={name,rate:source?.rate??1,loop:!!PB.loops[name]};
  const same=!!source&&name===source.n;
  const looping=extra.loop??(same?!!source.loop:!!PB.loops[name]);
  const originalOcc=source?.mapOcc,originalGain=source?.routeGain;
  const restore=()=>{if(source){source.mapOcc=originalOcc;source.routeGain=originalGain;}};
  const stop=tick((dt,t)=>{
    if(t<next)return;next=t+.16;
    const portal=map.route(goal);S.nav={...portal,final:{x:goal.x,z:goal.z}};
    const blocked=!map.sight(me,goal), guide=clamp(levels?.guide??1,0,1);
    const active=blocked&&S.mode==='walk'&&guide>0&&map.sight(me,portal);
    if(source)source.mapOcc=blocked?Math.max(originalOcc||0,.70):originalOcc;
    if(proxy?.dead||proxy?.stopping)proxy=null;
    if(active&&(!same||(!source.dead&&!source.stopping))){
      // Retain the loop/tap across visibility and guide changes. It fades
      // to zero while inactive and resumes its existing phase at the doorway.
      const strength=Math.min(1.4,Math.max(0,source?.g??extra.g??1)*.82)*guide;
      if(!proxy)proxy=play(name,{mode:'poi',ref:source?.ref??4,wet:Math.min(.32,source?.wet??.32),
        ...extra,x:portal.x,z:portal.z,y:0,loop:looping,g:0,skipMap:true,...(same?{routeFrom:source}: {})});
      if(proxy&&!proxy.dead&&proxy.dur>0){proxy.x=portal.x;proxy.z=portal.z;proxy.g=strength;
        if(source)source.routeGain=(originalGain??1)*(1-.86*guide);
      }else {if(source)source.routeGain=originalGain;proxy=null;}
    }else{
      if(proxy){if(same||looping)proxy.g=0;else{proxy.stop(.10);proxy=null;}}
      if(source)source.routeGain=originalGain;
    }
  });
  return ()=>{if(closed)return;closed=true;stop();if(proxy)proxy.stop(.10);restore();S.nav=null;};
}

// ------------------------------------------------------------------ 2. district five: a living district
SC.push({ name:'District Five',need:()=>[...ROAD,'book_open','book_break','roller_0','roller_1','wick_wood','wick_roll','wick_tie','pane_slide','pane_frame','pie_tray','pie_paper','pie_tongs','door_sill',...V('nr_ledger_vent','nr_ledger_nail','nr_stall_refill','nr_market_service','m1b','m2','m2b',/^mb[23][ls]$/,/^mb[4-7]$/,/^ml[1-4]$/,/^mv[1-3]$/,'mp',/^h[lrbf]$/,'pz','x','lw_intro','lw_sellerCall','lw_helpChoice','lw_coinhunt','lw_reward','lw_courierChoice','lw_useClue','lw_tail','lw_wait','lw_password','lw_archive','lw_crowd1','lw_crowd2','lw_crowdHelp','lw_crowdBroke','lw_archiveCall','lw_archiveStory','lw_nearPerson','lw_courierNear','lw_courierEscape','lw_courierOffer','nm_mid_seller_return',/^nm_market_/,/^nm_post_/,/^nm_memorial(?:_|$)/,/^n3m_(?:archive|works)_/,'n4m_tape_near', 'dr_market_gate'),'market','cab','fountain','fire','zin','zout','ok','no','good','bump','door','doorc','creak','coins','step0','step1','step2','step3','step4','bell0','mbox','siren','cloth',...V('pm','pt','x1'),'tapeon','tapehiss','lw_market','lw_market_rustle','lw_cart','cart_passing','cart_restart','courier_keys0','coin_roll0','coins_taken','lw_creak','lw_vault','lw_throw','chain','clunk','drip0','bell1','bell2','memorial_catch','memorial_bell','wind','ns3_shutter_slide','ns3_brass_key'],async go(){
  await crossRoad();
  PB.setRoom(.7,.22,4500,.018);put(0,2);
  const ARC={x:14,z:-24},FTN={x:-9,z:-24},STALL={x:4.4,z:-1.8},COINS={x:23,z:-7},ARCHIVE={x:-19,z:-13},POST={x:-22,z:-1},MEMORIAL={x:-11,z:-36},WORKS={x:-29,z:-25};
  const streetRects=[
    [-6,7,-5,5],[4,13,-2,3],[10,18,-11,3],[12,16,-21,-8],
    [5,18,-29,-19],[-12,8,-29,-19],[-14,-7,-22,-8],[-12,-6,-12,3],[-10,-3,-4,4],
    [1,6,-24,-17],[-2,5,-18,-14],
    [16,22,-9,-5],[20,27,-12,-3],[-19,-12,-16,-11],[-23,-17,-18,-9],
    [-19,-10,-3,2],[-26,-17,-5,4],[-13,-7,-34,-26],[-16,-5,-40,-31],
    // Reconnection paths turn former dead ends into a small street network.
    [-22,-19,-10,-4],[-6,1,-36,-31],[-2,4,-34,-27]
  ], streetZones=[
    {test:(x,z)=>x<-20&&z<-18,name:'Covered works passage',room:[.46,.48,1850,.016],rate:.82,stepWet:.76},
    {test:(x,z)=>z<-31,name:'Workers’ memorial',open:'wood',high:9,trees:.12,wall:'wood',surfaceOf:'grit',room:[1.6,.59,3000,.034],rate:.88,stepWet:.48},
    {test:(x,z)=>x<-17&&z>-6,name:'Disused listening post',room:[.36,.23,2050,.015],rate:1.08,stepWet:.32},
    {test:(x,z)=>x>19,name:'Cart workshop',wall:'wood',high:3,room:[.40,.34,6400,.010],rate:1.06,stepWet:.46},
    {test:(x,z)=>x<-16,name:'Forgotten archive',room:[2.0,.63,2200,.042],rate:.8,stepWet:.85},
    {test:(x,z)=>z<-19,name:'Courtyard',open:'courtyard',high:15,wall:'stone',room:[1.35,.34,3300,.032],rate:.92,stepWet:.58},
    {test:(x,z)=>z<-5,name:'Covered passage',room:[.86,.45,2700,.024],rate:1.05,stepWet:.66},
    {test:()=>true,name:'Market square',open:'courtyard',high:7,wall:'brick',room:[.55,.16,4800,.014],stepWet:.12}
  ];const map=acousticMap(streetRects,streetZones);await prep(map,{map:undefined});PB.map=map;PB.acoustics?.enter('ground-map',spot(map));
  // The way into the works opens while you are walking about, so it is worked out now.
  const opened=acousticMap([...streetRects,[-25,-20,-32,-16],[-25,-14,-35,-29],[-32,-24,-28,-22]],streetZones);PB.acoustics?.ready('ground-map',spot(opened,{map:undefined}));
  const world=S.world={area:'District Five',phase:'arrival',near:null,route:null,aid:store.get('marketAid',false),archive:false,archiveKnown:store.get('epic.market.archive',false),courier:{state:'idle',waits:0},events:0,conversations:0,post:false,memorial:false,discoveries:[],postHeard:false,postCanceled:0,propaganda:0,worksOpen:false,worksKey:false,worksVisited:false,tapeReady:false};
  const surveyLandmarks=[
    {id:'market-seller',title:'A seller calling for help',...STALL,get found(){return world.aid;}},
    {id:'market-archive',title:'A creaking shutter',...ARCHIVE,get found(){return world.archive;}},
    {id:'market-listening-post',title:'A loose wire humming',...POST,get found(){return world.post;}},
    {id:'market-memorial',title:'Small bells in a distant courtyard',...MEMORIAL,get found(){return world.memorial;}},
    {id:'market-musicbox',title:'A faint music-box tune',x:2,z:-16,get found(){return store.get('tapes',[]).includes(1);}}
  ];S.surveyLandmarks=[];
  const marketBed=play('market',{mode:'bed',loop:true,g:.45});
  let worksAir=null,worksAt=now()+2;
  function openWorks(){
    if(world.worksOpen)return;world.worksOpen=true;
    // The archivist physically unlatches the shutter. Rebuild reverse BFS
    // caches without replacing the shared map object held by the navigator.
    Object.assign(map,opened);PB.acoustics?.enter('ground-map',spot(map));
    surveyLandmarks.push({id:'market-works-bay',title:'A loose metal rattle in the works passage',...WORKS,get found(){return world.worksKey;}});
    worksAir=play('lw_vault',{...WORKS,loop:true,g:.48,ref:3.6,wet:.36,rate:1.18});
  }
  const crowdPockets=[play('lw_market',{x:-4,z:2,loop:true,g:.32,ref:4,wet:.10}),play('lw_market',{x:16,z:-6,loop:true,g:.29,ref:4,wet:.22,rate:.93})];
  let marketBase=.45,noticeVoice=null,noticeHushed=false;
  const mixCrowd=()=>{const h=noticeHushed?.52:1;marketBed.fade(marketBase*h,.24);crowdPockets.forEach((v,i)=>v.fade([.32,.29][i]*h,.24));world.noticeHushed=noticeHushed;};
  play('fire',{x:-10,z:-12,loop:true,g:.48,ref:2.8});
  play('fire',{x:1,z:-26,loop:true,g:.35,ref:3.4});
  play('lw_vault',{...ARCHIVE,loop:true,g:.38,ref:4,wet:.72});
  const postWire=play('lw_vault',{...POST,loop:true,g:.42,ref:4,wet:.05,rate:1.35});
  let courtyardBell=null;
  const memorialAir=play('wind',{...MEMORIAL,loop:true,g:.26,ref:4,wet:.52});
  const cab=play('cab',{...ARC,loop:true,mode:'poi',g:1.5,ref:5,wet:.3});
  const ftn=play('fountain',{...FTN,loop:true,mode:'poi',g:.75,ref:3.4});
  play('fire',{x:5,z:-3,loop:true,g:.52,ref:2});
  // The stalls have work of their own. Speech is local and finite. A second
  // visit can catch a different part of a job without repeating a sales call.
  const stalls=[
    {x:-4.5,z:-2.5,lines:[],work:['wick_wood','wick_roll','wick_tie']},
    {x:15,z:-5,lines:[],work:['pane_slide','pane_frame']},
    {x:-10,z:-14,lines:[],work:['pie_tray','pie_paper','pie_tongs']},
    {x:4,z:-25,lines:[],work:[]}
  ].map((s,i)=>({...s,visit:false,call:0,task:0,workAt:now()+2+i,ready:Infinity}));
  // One pair per location. The second voice can be lost around a corner.
  const exchanges=[
    {x:-3,z:-1,key:'nm_market_passer',reply:'nm_market_passer_reply'},
    {x:14,z:-5,key:'lw_crowdBroke',when:()=>world.cartSeen},
    ...(!store.get('epic.flood.docket',false)?[]:store.get('epic.flood.rescue',false)?
      [{x:10.94,z:-1.51,key:'lw_crowd1',reply:'lw_crowd2'}]:
      [{x:10.94,z:-1.51,key:'nr_ledger_vent',reply:'nr_ledger_nail'}]),
    {x:6,z:1,key:'lw_crowdHelp',when:()=>world.aid}
  ];
  const publicNotices=[];   // the loudspeaker used to talk over the market
  // The driver is only reprimanded once a cart has actually gone through.
  let cartNotice=false;
  // The first two shops are still opening. Each shutter belongs to a
  // doorway. Walk on and it recedes. Stand still and hear the stop.
  const shutters=[{x:-7.25,z:-8.6,n:'roller_0'},{x:17.4,z:-10.5,n:'roller_1'}];
  let tan=Infinity,tn=0,quiet=false,free=true,cityT=now()+5,streetT=now()+3,cartT=now()+11,archiveT=now()+2,sideEnabled=true,said={},invite=null,postAt=now()+2.5,memAt=now()+4.8;
  let nextLine=Infinity,doing=null,asideVoice=null,quietUntil=0;
  const streetReady=()=>free&&!quiet&&!held.Z&&!PB.zoomOn&&!surveyActive&&S.mode==='walk'&&
    world.phase==='explore'&&!world.near&&!world.tapeReady&&rel(ARC.x,ARC.z).d>4.5&&
    !['Workers’ memorial','Disused listening post','Forgotten archive','Covered works passage'].includes(world.area);
  function overhead(key,pos){
    const v=play('v_'+key,{...pos,voiceLane:'ambient'});
    quietUntil=now()+v.dur+2.6;
    nextLine=now()+v.dur+rnd(4.1,6.4);asideVoice=v;
    if(v.dur>0&&S.caps&&!$('cap').dataset.id)caption(v.asset.slice(2));
    return v;
  }
  function stallLife(t){
    let closest=Infinity,job=null;
    for(const s of stalls){
      const d=rel(s.x,s.z).d;
      if(d>7){s.visit=false;s.ready=Infinity;}
      if(d>6.8||!map.sight(me,s))continue;
      if(d<5.8&&!s.visit){
        s.visit=true;s.ready=t+rnd(1.25,1.77);
        // Re-entering the six-metre circle doesn't restart a job.
        if(s.task===0)s.workAt=Math.max(t+.23,Math.min(s.workAt,t+1.88));
      }
      if(s.work.length&&t>s.workAt&&d<closest){closest=d;job=s;}
    }
    const roller=shutters.find(o=>!o.up&&rel(o.x,o.z).d<7.5&&map.sight(me,o));
    if(roller&&(!doing||doing.dead||doing.stopping)){
      roller.up=true;
      doing=fx(roller.n,{x:roller.x,z:roller.z,y:.72,g:.69,ref:4.2,wet:.22});
      world.rollers=(world.rollers||0)+1;
      return;
    }
    if(job&&(!doing||doing.dead||doing.stopping)){
      const s=job;
      doing=fx(s.work[s.task++%s.work.length],{x:s.x,z:s.z,y:-.73,g:.49,ref:3.4,wet:.148});
      s.workAt=t+doing.dur+rnd(4.4,9.7);
      world.stallActions=(world.stallActions||0)+1;
    }
  }
  function localSpeech(t){
    if(t<nextLine||[...PB.srcs].some(liveVoice))return;
    const near=exchanges.find(c=>!c.spoken&&(!c.when||c.when())&&rel(c.x,c.z).d<4.6&&map.sight(me,c));
    const s=stalls.find(s=>s.call<s.lines.length&&s.visit&&t>s.ready&&rel(s.x,s.z).d<5.6&&map.sight(me,s));
    if(s&&(!s.call||!near)){
      const v=overhead(s.lines[s.call++],{x:s.x,z:s.z,g:.99,ref:3.7,wet:.19});
      s.ready=t+v.dur+16;
    }else if(near){
      near.spoken=true;world.conversations++;
      const v=overhead(near.key,{x:near.x,z:near.z,g:.99,ref:3.9,wet:.21});
      if(near.reply)wait(v.dur+.296).then(()=>{
        if(S.world!==world||asideVoice!==v||v.stopping||!streetReady()||PB.focus>.15||
           [...PB.srcs].some(liveVoice)||rel(near.x,near.z).d>6.5||!map.sight(me,near))return;
        overhead(near.reply,{x:near.x+.97,z:near.z-.58,g:1.03,ref:3.9,wet:.19});
      },()=>{});
    }else if(t>tan&&tn<publicNotices.length){
      const key=world.cartSeen&&tn>0&&!cartNotice?'m1b':publicNotices[tn++];
      if(key==='m1b')cartNotice=true;
      noticeVoice=overhead(key,HOME.tan);world.propaganda++;
      noticeHushed=true;world.noticeHushCount=world.propaganda;mixCrowd();
      tan=t+noticeVoice.dur+rnd(32,43);
    }
  }
  // Voices address passers-by when they walk past; background foley has its own world
  // position and moves independently. Foreground dialogue and zoom get priority.
  tick((dt,t)=>{
    if(noticeHushed&&!liveVoice(noticeVoice)){noticeHushed=false;mixCrowd();}
    if(asideVoice&&!liveVoice(asideVoice)&&$('cap').dataset.id===asideVoice.asset?.slice(2))uncap(asideVoice.asset.slice(2));
    if(quiet||PB.zoomOn||PB.focus>.15||surveyActive){
      if(S.mode==='walk'&&PB.focus>.15)nextLine=Math.max(nextLine,t+3.42);
      return;
    }
    // Side discoveries have distinct, locally audible signatures, never layered over foreground lines.
    if(world.worksOpen&&!world.worksKey&&t>worksAt){worksAt=t+rnd(2.8,4.1);if(rel(WORKS.x,WORKS.z).d<19)fx('ns3_brass_key',{...WORKS,g:.85,ref:5,wet:.36,rate:.90,mode:'poi'});}
    if(t>postAt&&sideEnabled&&!world.post){postAt=t+rnd(2.8,4.6);if(rel(POST.x,POST.z).d<17){play('chain',{...POST,g:.65,ref:5,wet:.10,rate:1.32});world.events++;}}
    if(t>memAt&&sideEnabled&&!world.memorial){memAt=t+rnd(5.6,9.2);if(rel(MEMORIAL.x,MEMORIAL.z).d<18){courtyardBell=play('bell2',{x:MEMORIAL.x-2.7,z:MEMORIAL.z+.4,y:2.1,g:.56,ref:5,wet:.74});world.events++;}}
    const tracking=world.phase!=='explore'||world.area==='Covered works passage';
    if(streetReady()){stallLife(t);localSpeech(t);}
    if(t>cityT){cityT=t+rnd(14,25);play('siren',{x:-13,z:-24,y:7,g:.18,ref:5,wet:.9});world.events++;}
    if(t>streetT){streetT=t+rnd(2.8,5.4);const x=me.x+rnd(-4,4),z=me.z+rnd(-4,4);if(map.inside(x,z))play('lw_market_rustle',{x,z,g:.37,ref:2,wet:.18,rate:rnd(.88,1.12)});}
    if(t>cartT&&!tracking&&world.phase==='explore'){
      cartT=t+rnd(27,39);
      if(rel(12,-1).d<10)world.cartSeen=true;
      const v=play('cart_passing',{x:10,z:-1,y:-.7,g:.64,ref:4,wet:.17}),a=t;
      const move=tick((dd,tt)=>{
        const k=clamp((tt-a)/3.86,0,1);v.x=10+6.6*k;
        if(k===1||v.dead){move();v.stop(1.4);}   // it rolls on out of hearing
      });world.events++;
    }
    if(t>archiveT&&sideEnabled&&!world.archive){
      archiveT=t+rnd(13,22);play('lw_creak',{...ARCHIVE,y:1.5,g:.72,ref:5,wet:.67});
      if(!said.archiveCall&&!tracking&&!world.near&&t>nextLine&&rel(ARCHIVE.x,ARCHIVE.z).d<7.8&&
         map.sight(me,ARCHIVE)&&![...PB.srcs].some(liveVoice)){
        said.archiveCall=true;overhead('lw_archiveCall',{...ARCHIVE,g:1.05,ref:6,wet:.35});
      }
    }
  });
  await wait(.69);later('nm_market_arrival',11);
  const startX=me.x,startZ=me.z;
  let introAt=now()+4.8;
  const orient=tick((dt,t)=>{
    if(world.phase!=='explore'||Math.hypot(me.x-startX,me.z-startZ)>1.25){orient();return;}
    if(PB.zoomOn||held.F||held.L||held.R||surveyActive)introAt=t+4;
    if(t<introAt||t<quietUntil||!free||S.mode!=='walk'||PB.focus>.14||[...PB.srcs].some(liveVoice))return;
    const intro=bark('lw_intro');
    if(intro.dur>0){quietUntil=t+intro.dur+5;orient();}
  });
  // Give the listener a clean read on the tune before anybody calls out.
  {const t=now();tan=t+12.5;nextLine=t+3.56;archiveT=t+4;postAt=t+3.2;memAt=t+5.5;}
  const movement=navigateMap(map,{free:()=>free,speed:3.55,onZone:z=>{if(!z)return;S.area=z.name;world.area=z.name;PB.setRoom(...z.room);marketBase=z.name==='Market square'?.59:z.name==='Covered passage'?.29:['Forgotten archive','Disused listening post','Workers’ memorial','Covered works passage'].includes(z.name)?.10:.45;mixCrowd();if(z.name==='Covered works passage')world.worksVisited=true;}});
  const stopOlderVoice=()=>{for(const v of PB.srcs)if(/^v_/.test(v.n)&&!v.dead&&!v.stopping)v.stop(.08);PB.focusEnd=Math.min(PB.focusEnd,now()+.08);};
  const talk=on=>{free=!on;quiet=on;if(on){mode('none');stopOlderVoice();doing?.stop(.14);}else nextLine=now()+4.1;PB.duck(on?.42:1,.4);};
  // Respond as soon as the question is clear. Keep the speaker's
  // directions running until a choice commits. Give each choice its
  // own input epoch, so a turn can never become an answer.
  const branch=async(id,kind,after,labels,at=null)=>{
    S.choiceKind=kind;S.aid=id;
    try{
      await say(id,at,{skip:false,gap:.04,answer:{after,labels}});
      const p=await chosen();
      mode('none');me_('ok',.25);await wait(.15);
      return p.k;
    }finally{S.choiceKind=null;}
  };
  const box=store.get('tapes',[]).includes(1)?null:play('mbox',{x:2,z:-16,loop:true,mode:'poi',g:1,ref:2.2,wet:.15});
  S.side=box;
  const offerMarket=proximityHint(.55),offerTape=proximityHint(.45);
  tick(()=>{
    S.surveyLandmarks=free&&S.mode==='walk'&&sideEnabled&&!S.goal?.listen?surveyLandmarks:[];
    if(!free||S.mode!=='walk')return;
    world.tapeReady=false;
    if(sideEnabled&&box&&S.side){const d=rel(box.x,box.z).d;S.sideNav=map.route(box);
      if(d<6&&!said.box&&PB.focus<.14){const v=bark('pm');if(v.dur>0)said.box=true;}
      world.tapeReady=d<1.85&&map.sight(me,box);
      if(offerTape(world.tapeReady?'box':null))bark('n4m_tape_near');
    }
    if(!sideEnabled){world.near=null;offerMarket(null);offerTape(null);return;}
    const seller=rel(STALL.x,STALL.z).d,archive=rel(ARCHIVE.x,ARCHIVE.z).d,post=rel(POST.x,POST.z).d,mem=rel(MEMORIAL.x,MEMORIAL.z).d;
    const works=rel(WORKS.x,WORKS.z).d;
    world.near=(world.worksOpen&&!world.worksKey&&works<3.1&&map.sight(me,WORKS))?'works':(!world.aid&&seller<4.5&&map.sight(me,STALL))?'seller':(!world.archive&&archive<3.8&&map.sight(me,ARCHIVE))?'archive':(!world.post&&post<4.3&&map.sight(me,POST))?'post':(!world.memorial&&mem<4.3&&map.sight(me,MEMORIAL))?'memorial':null;
    if(!offerMarket(world.tapeReady?null:world.near))return;
    if(world.near==='works'&&!said.works&&PB.focus<.1&&!PB.zoomOn){said.works=true;bark('lw_nearPerson');}
    if(world.near==='seller'&&!said.seller&&!PB.zoomOn&&PB.focus<.1){said.seller=true;invite=bark('lw_sellerCall',{...STALL,g:1.45,ref:3.5});}
    if(world.near==='post'&&!said.post&&PB.focus<.1&&!PB.zoomOn){said.post=true;bark('nm_post_prompt',{fix:true,x:.3,z:-.9,g:1.25});}
    if(world.near==='memorial'&&!said.memorial&&PB.focus<.1&&!PB.zoomOn){said.memorial=true;bark('lw_nearPerson');}
    if(world.near==='archive'&&!said.archive&&!PB.zoomOn&&PB.focus<.1){said.archive=true;bark('lw_archive');}
  });
  const listenDirection=(goal,audible,inRangeLine='pz')=>{
    const target=audible()?goal:map.route(goal),p=rel(target.x,target.z);
    return Math.abs(p.a)<.4?(audible()?inRangeLine:'hf'):Math.abs(p.a)>2.3?'hb':p.a<0?'hl':'hr';
  };
  async function reach(goal,r,{src=null,side=true,beacon=null,single=false}={}){
    const oldAid=S.aid;sideEnabled=side;let best=99,last=now(),attempt=0,stationary=0;
    let lastX=me.x,lastZ=me.z;
    while(true){
      if(goal===ARC)setConfirmGoal(goal,r,'dr_market_gate');else S.goal=goal;S.surveyLandmarks=side?surveyLandmarks:[];mode('walk');const endCue=single?tick(()=>{
        const portal=map.route(goal);S.nav={...portal,final:{x:goal.x,z:goal.z}};
      }):routeCue(map,goal,src||(goal===ARC?cab:goal===FTN?ftn:null),beacon?{name:beacon}:{});
      let reason;
      try{reason=await until(()=>{
        if(goal===ARC?confirmArrival(goal,r,map,'dr_market_gate'):rel(goal.x,goal.z).d<r&&(goal!==FTN||map.sight(me,{x:FTN.x-1.5,z:FTN.z-2.2})))return 'arrived';
        if(take('I')&&side){if(world.tapeReady)return 'tape';if(world.near)return world.near;}
        const p=rel(map.route(goal).x,map.route(goal).z),d=rel(goal.x,goal.z).d;
        if(d<best-1.1){best=d;last=now();}
        // Allow someone standing still to actually listen. After two
        // unasked-for bearings, wait for a few more steps. Repeat still
        // answers on the first press, including in the gaps between lines.
        const t=now();
        if(Math.hypot(me.x-lastX,me.z-lastZ)>2.8){stationary=0;lastX=me.x;lastZ=me.z;}
        if(PB.zoomOn||held.Z||surveyActive||world.near||world.tapeReady||PB.focus>=.15)quietUntil=Math.max(quietUntil,t+2.6);
        if(stationary<2&&t>=quietUntil&&t-last>(attempt===0?8:stationary?19:12)&&S.mode==='walk'&&
           !(S.goal?.confirm&&d<r)&&![...PB.srcs].some(liveVoice)){
          const turn=!attempt&&oldAid==='nm_market_arrival'&&!said.turn;
          const zoom=!turn&&attempt===1&&!said.z;
          const voice=bark(turn?'m2':zoom?'m2b':Math.abs(p.a)<.4?'hf':Math.abs(p.a)>2.3?'hb':p.a<0?'hl':'hr');
          if(voice.dur>0){
            last=t+voice.dur;best=d;stationary++;lastX=me.x;lastZ=me.z;attempt++;
            if(turn)said.turn=true;
            if(zoom)said.z=true;
            nextLine=Math.max(nextLine,last+1.25);
          }
        }
        return false;
      });}finally{endCue();if(single)S.nav=null;}
      if(reason==='arrived'){sideEnabled=true;return;}
      if(reason==='tape'){world.tapeReady=false;S.side=S.sideNav=null;box.stop(.2);talk(true);await say('pt');await tape(1);talk(false);}
      if(reason==='seller'){await helpSeller();}
      if(reason==='post'||reason==='memorial'){
        talk(true);const hit=reason==='post',where=hit?POST:MEMORIAL,key=hit?'market-listening-post':'market-memorial';
        let completed=true;
        if(hit){
          // Interaction switches on a physical receiver. The player must align
          // and hear an actual transmission, not be told its conclusion.
          fx('clunk',{...where,g:.72,ref:4,wet:.06});await wait(.32);
          fx('ns_relay_chatter',{...POST,g:.55,ref:5,wet:.09});await wait(.15);await say('nm_post_tune',null,{gap:.06});
          const oldPhase=world.phase;world.phase='post-listen';S.goal={...POST,listen:true};S.sideNav=null;
          sideEnabled=false;free=true;quiet=true;mode('walk');S.aid='nm_post_tune';
          const carrier=play('tapehiss',{...POST,loop:true,mode:'poi',g:.60,ref:4,wet:.06,rate:.84});
          let active=null,heard=false,repeatPost=false;
          const audible=()=>rel(POST.x,POST.z).d<5.3&&map.sight(me,POST);
          const route=routeCue(map,POST,carrier,{name:'tapehiss',loop:true});
          S.replayAction=()=>{if(active){repeatPost=true;clearInput();}else bark(listenDirection(POST,audible,'nm_post_tune'));};
          try{
            while(true){
              const r=await until(()=>take('I')||rel(POST.x,POST.z).d>5.3?'leave':held.Z&&audible()&&Math.abs(rel(POST.x,POST.z).a)<.50?'listen':false);
              if(r==='leave')break;
              // Once aligned, keep the exact source spatially stable;
              // losing alignment or releasing listen interrupts the message.
              active=play('v_nm_post_transmission',{...POST,mode:'poi',g:1.45,ref:6,wet:.06});
              caption('nm_post_transmission');PB.focusEnd=now()+active.dur;carrier.fade(.12,.10);const end=now()+active.dur+.06;
              const res=await until(()=>take('I')||rel(POST.x,POST.z).d>5.3?'leave':repeatPost||!held.Z||!audible()||Math.abs(rel(POST.x,POST.z).a)>.66?'lost':now()>=end?'heard':false);
              uncap('nm_post_transmission');if(res!=='heard'){active.stop(.06);syncSpeechFocus();}if(repeatPost){repeatPost=false;clearInput();}active=null;
              if(res==='heard'){heard=true;break;}if(res==='leave')break;
              carrier.fade(.58,.10);await wait(.14);
            }
          }finally{route();carrier.stop(.12);if(active)active.stop(.06);S.replayAction=null;}
          talk(true);world.phase=oldPhase;completed=heard;
          if(heard){PB.caseNotes?.record('nm_post_transmission','nm_post_transmission',S.scene,S.practice);world.post=world.postHeard=true;postWire.fade(.10,.4);store.set('marketService',true);store.set('epic.market.post',true);await say('nm_post_ack',null,{gap:.10});}
          else world.postCanceled++;
        }else{
          courtyardBell?.stop(.21);
          await say('nm_memorial',{...where,g:1.35,ref:6,wet:.18},{gap:.31});
          // Other workers' bells hang farther down the courtyard. This
          // one is Shaun's. Let the player hear the difference first.
          fx('memorial_catch',{...where,y:.47,g:1.06,ref:5,mode:'poi',wet:.24});
          await wait(.30);
          if(!S.saved)fx('memorial_bell',{...where,y:.65,g:.96,ref:5,mode:'poi',wet:.56});
          world.memorialTone=S.saved?'still':'rang';
          await wait(S.saved?.97:1.32);
          await say(S.saved?'nm_memorial_saved':'nm_memorial_left',{...where,g:1.35,ref:6,wet:.18},{gap:.23});world.memorial=true;store.set('epic.market.memorial',true);memorialAir.fade(.14,.6);
        }
        if(completed){
          if(!world.discoveries.includes(key))world.discoveries.push(key);
          store.set('stories',[...new Set([...store.get('stories',[]),hit?'listening-post':'memorial'])]);
          const journal=store.get('discoveries',[]),entry={id:key,title:hit?'A forgotten listening post':'Names without dates',line:hit?'nm_post_transmission':S.saved?'nm_memorial_saved':'nm_memorial_left'};store.set('discoveries',journal.some(x=>x.id===key)?journal.map(x=>x.id===key?entry:x):[...journal,entry]);
          me_('good',.23);
        }
        talk(false);
      }
      if(reason==='works'){
        talk(true);worksAir?.fade(.08,.3);fx('ns3_brass_key',{...WORKS,g:.75,ref:4,wet:.2});await wait(.21);
        await say('n3m_works_key',{...WORKS,g:1.5,ref:5,wet:.16},{gap:.10});fx('ns3_brass_key',{fix:true,x:.25,z:-.25,g:.66,wet:.05});
        world.worksKey=true;store.set('epic.market.worksKey',true);world.discoveries.push('market-works-bay');
        const j=store.get('discoveries',[]);if(!j.some(x=>x.id==='market-works-bay'))store.set('discoveries',[...j,{id:'market-works-bay',title:'The works passage key',line:'n3m_works_key'}]);me_('good',.2);talk(false);
      }
      if(reason==='archive'){
        talk(true);
        const desk={fix:true,x:-.37,z:-.58,y:-.37,g:.54,wet:.095,ref:3,mode:'poi'};
        fx('book_open',desk);await wait(1.04);
        await say('lw_archiveStory',{...ARCHIVE,ref:4},{gap:.25});
        // The end of the column can be felt before the keeper moves on.
        world.tracedDate=await listenHere('Trace the column',1.64,{detail:true});
        if(world.tracedDate){
          fx('book_break',{...desk,x:.14,g:.91});await wait(1.68);
          store.set('epic.market.tracedDate',true);
        }
        fx('lw_creak',{...ARCHIVE,g:.58,wet:.8});await wait(.37);
        world.archive=world.archiveKnown=true;store.set('epic.market.archive',true);
        if(!world.discoveries.includes('market-archive'))world.discoveries.push('market-archive');
        const stories=store.get('stories',[]);if(!stories.includes('archive'))store.set('stories',[...stories,'archive']);
        const journal=store.get('discoveries',[]);if(!journal.some(v=>v.id==='market-archive'))store.set('discoveries',[...journal,{id:'market-archive',title:'The forgotten archive',line:'lw_archiveStory'}]);
        await say('n3m_archive_shutter',{...ARCHIVE,g:1.45,ref:5,wet:.3},{gap:.10});const shutter=fx('ns3_shutter_slide',{x:-22,z:-17,g:.85,ref:4,wet:.52});await wait(Math.min(1.6,shutter.dur+.05));openWorks();
        me_('good',.25);talk(false);
      }
      sideEnabled=side;S.aid=oldAid;best=99;last=now();stationary=0;
    }
  }
  async function helpSeller(){
    // The seller asks once. If they are still asking, let them finish; if the player heard it all, go straight to the choice.
    let heard=invite&&invite.dur>0&&invite.g>0;
    if(heard&&!invite.dead){free=false;quiet=true;mode('none');await until(()=>invite.dead||invite.stopping,invite.dur+.5);heard=invite.g>0;}
    invite=null;talk(true);S.aid='lw_helpChoice';if(!heard)await say('lw_sellerCall',{fix:true,x:.5,z:-1,g:1.1});
    const choice=await branch('lw_helpChoice','seller',.17,['Help the seller','Keep exploring']);
    if(choice==='R'){talk(false);return;}
    await say('lw_coinhunt',{fix:true,x:.3,z:-1,g:1.15});talk(false);world.phase='coins';S.aid='lw_coinhunt';
    const cart=play('lw_cart',{...COINS,loop:true,mode:'poi',g:.61,ref:5,wet:.18});
    const roll=tick((dt,t)=>{
      if(S.mode!=='walk'||t<(world.coinAt||0))return;
      world.coinAt=t+rnd(2.1,3.3);
      const inView=map.sight(me,COINS);
      fx('coin_roll0',{...(inView?COINS:map.route(COINS)),y:-1.25,g:inView?.97:.65,ref:4,
        wet:.16,mode:'poi',skipMap:!inView});
    });
    await reach(COINS,1.9,{src:cart,side:false,beacon:'lw_cart'});roll();cart.stop(.15);
    talk(true);
    for(const s of PB.srcs)if(s.n==='coin_roll0')s.stop(.16);
    fx('coins_taken',{fix:true,x:.22,y:-.74,z:-.37,g:.86,ref:3,wet:.095,mode:'poi'});
    await wait(.69);await say('nm_mid_seller_return');talk(false);
    world.phase='return-coins';S.aid='nm_mid_seller_return';let callAt=now()+.13;
    // The seller asked for the lost coins already; now the sound of their stall
    // is the beacon, so avoid replaying the old request after the coins are found.
    const voice=tick((dt,t)=>{
      if(t<callAt||PB.focus>.15)return;
      callAt=t+rnd(2.4,3.55);
      const visible=map.sight(me,STALL);
      fx('coins',{...(visible?STALL:map.route(STALL)),g:visible?1.27:1.1,ref:5,mode:'poi',skipMap:!visible});
    });
    await reach(STALL,2.1,{side:false,beacon:'coins',single:true});voice();talk(true);
    fx('coins',{...STALL,mode:'poi',g:.63,ref:4,wet:.17});await wait(.28);
    await say('lw_reward',{fix:true,x:.3,z:-1.2,g:1.15});world.aid=true;store.set('marketAid',true);store.set('stories',[...new Set([...store.get('stories',[]),'seller'])]);me_('good',.3);talk(false);
    world.phase='explore';
  }
  async function fountain(){
    world.route='fountain';world.phase='fountain';S.aid='mb4';cab.fade(.55);ftn.fade(1.5);await reach(FTN,3.5);
    talk(true);ftn.fade(.65,.25);await say('pz',null,{gap:.04});free=true;quiet=true;mode('walk');
    const lads={x:FTN.x-1.5,z:FTN.z-2.2},ids=['ml2'];let i=0,t0=now()+9;
    const audible=()=>rel(lads.x,lads.z).d<7&&map.sight(me,lads);
    S.goal={...lads,listen:true};S.aid='pz';S.sideNav=null;const mur=play('lw_market',{...lads,loop:true,mode:'poi',g:.27,ref:3.6,rate:.89});
    const route=routeCue(map,lads,mur,{name:'lw_market',loop:true,rate:.89});let active=null,repeatPhrase=false;
    S.replayAction=()=>{if(active){repeatPhrase=true;clearInput();}else bark(listenDirection(lads,audible));};
    try{await wait(.18);
      while(i<ids.length){await until(()=>{
        if(held.Z&&Math.abs(rel(lads.x,lads.z).a)<.42&&audible())return true;
        if(now()>t0){t0=now()+7;bark(listenDirection(lads,audible));}
        return false;
      });
        stopOlderVoice();mur.g=0;active=play('v_'+ids[i],{...lads,x:lads.x+(i%2)*.8,mode:'poi',g:1.4,ref:5,wet:.1});PB.focusEnd=now()+active.dur;const voiced=active.asset.slice(2);caption(voiced);const end=now()+active.dur+.12;
        const lost=await until(()=>repeatPhrase||!held.Z||Math.abs(rel(lads.x,lads.z).a)>.6||!audible()?'lost':now()>end);
        uncap(voiced);if(lost==='lost'){active.stop(.06);syncSpeechFocus();mur.g=.27;t0=now()+6;}else{if(ids[i]==='ml2')PB.caseNotes?.record('ml2',voiced,S.scene,S.practice);i++;mur.g=.27;}
        if(repeatPhrase){repeatPhrase=false;clearInput();}active=null;t0=now()+6;
      }
    }finally{route();S.replayAction=null;active?.stop(.06);mur.stop();}ftn.fade(.5);me_('good',.2);
  }
  async function courier(){
    world.route='courier';world.phase='tail';S.aid='lw_tail';talk(true);await say('lw_tail');await say('lw_courierEscape');talk(false);mode('walk');sideEnabled=false;
    const c={x:14,z:-18.2},way=[{x:14,z:-16},{x:14,z:-10},{x:14,z:-3},{x:14,z:-1},{x:8,z:0},{x:3,z:0}];
    let wi=0,keyAt=0,walked=0,nextFoot=.23,waiting=false,nearUntil=0,closeCooldown=now()+2;
    let crossing=null,crossStart=0,crossed=false,waitCall=false,activeKeys=null,hintUntil=0;
    world.courier.state='moving';
    // A missed corner is recoverable by ear. The physical source stays
    // put, its keys come from the entrance of the connecting passage.
    const keys=()=>{
      const inView=map.sight(me,c),portal=inView?c:map.route(c);
      world.courier.portal=!inView;
      activeKeys=fx('courier_keys0',{...portal,g:inView?1.09:.92,ref:5,mode:'poi',wet:inView?.14:.22,skipMap:!inView});
    };
    S.goal=c;
    S.replayAction=()=>{
      if(S.mode!=='walk'||now()<hintUntil||!free)return;
      const v=bark(listenDirection(c,()=>false));
      hintUntil=now()+v.dur+.05;
      keyAt=hintUntil;clearInput();
    };
    const watch=tick((dt,t)=>{
      // Keep the cart attached to its sound even when the player asks
      // for directions. The courier waits while the directions are read.
      if(crossing)crossing.x=10.4+6.35*clamp((t-crossStart)/3.85,0,1);
      if(!free||S.mode!=='walk'||t<hintUntil)return;
      const d=rel(c.x,c.z).d,far=d>8.5||(!map.sight(me,c)&&d>4.5);
      if(wi===3&&!crossed&&!crossing&&!far){
        crossing=fx('cart_passing',{x:10.4,y:-.86,z:-1.25,g:.98,ref:4.8,mode:'poi',wet:.18});
        crossStart=t;waitCall=true;world.courier.carts=1;
      }
      if(crossing){
        const progress=clamp((t-crossStart)/3.85,0,1);
        if(waitCall&&progress>.11&&progress<.38){
          waitCall=false;
          bark('lw_wait',{...c,g:1.21,ref:5,wet:.1});
        }
        if(progress>=1){
          crossed=true;crossing.stop(1.4);crossing=null;
          fx('cart_restart',{x:16.7,z:-1.1,g:.42,ref:4.5,wet:.18});
        }
      }
      if(far||crossing){
        if(!waiting){waiting=true;world.courier.waits++;}
        world.courier.state=crossing?'cart':'waiting';
      }else if(wi<way.length){
        if(d<1.15&&t>closeCooldown){
          closeCooldown=t+9;nearUntil=t+1.2;world.courier.close=(world.courier.close||0)+1;
          bark('lw_courierNear',{...c,g:1.04,ref:3,wet:.115});
        }
        waiting=false;world.courier.state=t<nearUntil?'making-space':'moving';
        const g=way[wi],dx=g.x-c.x,dz=g.z-c.z,dist=Math.hypot(dx,dz);
        if(dist<.15)wi++;
        else{
          const delta=Math.min(dist,dt*(t<nearUntil?2.54:1.88));
          c.x+=dx*delta/dist;c.z+=dz*delta/dist;walked+=delta;
          if(walked>=nextFoot){
            nextFoot=walked+rnd(.848,.996);
            fx('step'+pick([0,1,2,3,4]),{...c,y:-1.22,g:.68,ref:3.84,wet:.18,mode:'poi'});
            world.courier.steps=(world.courier.steps||0)+1;
          }
        }
      }
      S.goal=c;const portal=map.route(c);S.nav={...portal,final:{...c}};world.courier.position={...c};world.courier.waypoint=wi;
      if(t>keyAt){keys();keyAt=t+(far?1.41:crossing?1.59:rnd(.914,1.073));}
    });
    const off=()=>{watch();crossing?.stop(.23);activeKeys?.stop(.13);S.replayAction=null;};
    while(true){
      const r=await until(()=>wi>=way.length&&rel(c.x,c.z).d<3.5&&map.sight(me,c)?'arrived':take('I')?'options':false);
      if(r==='arrived')break;
      talk(true);const choice=await branch('lw_courierOffer','courier-switch',.2,['Keep following','Go to fountain']);talk(false);mode('walk');
      if(choice==='R'){off();world.courier.state='abandoned';S.nav=null;sideEnabled=true;talk(true);await say('mb4');talk(false);await fountain();return;}
      S.aid='lw_tail';world.courier.state='moving';
    }
    off();world.courier.state='arrived';S.nav=null;sideEnabled=true;
    talk(true);await say('pz',null,{gap:.03});free=true;quiet=true;mode('walk');
    world.phase='courier-listen';S.goal={...c,listen:true};S.aid='pz';let next=now()+1.1,active=null,repeatPhrase=false;const audible=()=>rel(c.x,c.z).d<5.2&&map.sight(me,c);
    S.replayAction=()=>{if(active){repeatPhrase=true;clearInput();}else bark(listenDirection(c,audible));};
    try{while(true){await until(()=>{const p=rel(c.x,c.z);if(now()>next){next=now()+3;const portal=map.route(c),visible=map.sight(me,c);S.nav={...portal,final:{...c}};fx('courier_keys0',{...(visible?c:portal),g:visible?1.05:.82,ref:4,mode:'poi',skipMap:!visible});}return held.Z&&Math.abs(p.a)<.45&&audible();});
      stopOlderVoice();active=play('v_lw_password',{...c,g:1.6,ref:6,mode:'poi',wet:.1});const voiced=active.asset.slice(2);caption(voiced);PB.focusEnd=now()+active.dur;const end=now()+active.dur+.12;
      const lost=await until(()=>repeatPhrase||!held.Z||Math.abs(rel(c.x,c.z).a)>.68||!audible()?'lost':now()>=end);uncap(voiced);
      if(lost==='lost'){active.stop(.06);syncSpeechFocus();if(repeatPhrase){repeatPhrase=false;clearInput();}active=null;continue;}
      PB.caseNotes?.record('lw_password',voiced,S.scene,S.practice);active=null;break;
    }}finally{S.replayAction=null;S.nav=null;active?.stop(.06);}me_('good',.2);
  }
  world.phase='explore';S.aid='nm_market_arrival';await reach(ARC,2.6);
  talk(true);const v=S.saved?'s':'l',D={fix:true,x:.2,z:-1.6,g:1.2};cab.fade(.5);await say('nm_market_door',D,{gap:.05});await say('mb2'+v,null,{gap:.08});await say('mb3'+v,D,{gap:.17});
  let route=null;
  if(world.aid&&await branch('lw_useClue','use-clue',1.82,['Use seller’s password','Investigate another route'])==='L')route='seller';
  if(!route)route=(await branch('lw_courierChoice','route',.83,['Fountain conversation','Follow courier']))==='L'?'fountain':'courier';
  talk(false);if(route==='fountain'){talk(true);await say('mb4');talk(false);await fountain();}else if(route==='courier'){await courier();}else{world.route='seller';world.phase='seller-clue';}
  store.set('marketRoute',world.route);talk(true);
  // If the seller already gave us the password we are still speaking
  // to the doorman. Do not send the listener back to the same door.
  if(route!=='seller'){
    await say('mb5');talk(false);S.aid='mb5';world.phase='return-arcade';cab.fade(1.6);
    await reach(ARC,2.6);talk(true);
  }
  cab.fade(.4);
  const response=await branch('mb6','password',2.52,['The night has ears','The night has knees'],D);
  S.knees=response==='R';await say(S.knees?'mb7':'nm_market_password',D,{gap:.08});
  world.phase='complete';S.surveyLandmarks=[];movement();fx('creak',{fix:true,x:0,z:-1.2,g:1});await wait(.54);PB.acoustics?.leave();PB.setRoom(.6,.3,2600,.012);
  footstep(-1,{surface:'wood',g:.87,wet:.19});fx('door_sill',{fix:true,x:-.19,y:-1.37,z:-.46,g:.45,wet:.16});await wait(.422);
  footstep(1,{surface:'wood',g:.76,wet:.21});await wait(.44);fx('doorc',{fix:true,x:0,z:.8,g:1});silence(.5);PB.duck(1);PB.map=null;await wait(.6);
} });

// ------------------------------------------------------------------ 3. slater's arcade
SC.push({ name: "Slater's arcade", need: () => ['ep_bell_air',...V('da_near',/^h[lrbf]$/),...V('nr_hand_back','nr_missing_him','a2s','a3','a4','a6','ab1','ab2','ab3','ag1','as','at','dm_arcade_machine','dm_arcade_machine_reply','dm_arcade_point',/^nm_arcade_/, 'n3m_arcade_latch', /^h[lrbf]$/,'da_near','nm_mid_arcade_left','dr_arcade_gate'), 'bar', 'cab', 'ball', 'ping', 'smack', 'cabinet_bank', 'cabinet_load', 'cabinet_jam', 'cabinet_jog', 'docket_touch', 'tray_token', 'win', 'point', 'lose', 'no', 'coins', 'applause', 'swing', 'good', 'woosh', ...V('x2'), 'tapeon','tapehiss','zin','zout','bump','ok','step0','step1','step2','step3','step4','chain','creak','doorc','lw_vault','clunk','lw_market','ep_archive_paper'], async go() {
  // Start outside the game room. An actual acoustic floor plan connects
  // a radio alcove and a training machine to Slater's main hall.
  PB.setRoom(.48,.29,4200,.018);put(0,2);
  const MAIN={x:0,z:-16},RADIO={x:-10,z:-7},TRAIN={x:10,z:-7};
  const map=acousticMap([[-4,4,-4,5],[-4,4,-12,-3],[-13,-3,-11,-4],[3,13,-11,-4],[-7,7,-20,-11]],[
    {test:(x,z)=>x<-4,name:'Receiver alcove',room:[.32,.20,2900,.012],stepWet:.24,rate:.85},
    {test:(x,z)=>x>4,name:'Machine workshop',room:[.8,.46,3000,.025],stepWet:.50,rate:1.03},
    {test:(x,z)=>z<-11,name:'Slater’s main hall',room:[1.35,.46,4400,.036],stepWet:.45,rate:1},
    {test:()=>true,name:'Arcade entrance',room:[.28,.14,2400,.010],stepWet:.24,rate:.94}
  ]);await prep(map);into(map);
  const world=S.world={part:'arcade',phase:'explore',area:'Arcade entrance',near:null,radio:false,training:false,practiceHits:0,discoveries:[],score:{you:0,him:0},coverExchanges:0,midClue:false,radioCorroboration:false,docketRead:false,latchHeard:false};
  const surveyLandmarks=[
    {id:'arcade-patrol-receiver',title:'Faint receiver hiss',...RADIO,get found(){return world.radio;}},
    {id:'arcade-training-cabinet',title:'A distant practice ping',...TRAIN,get found(){return world.training;}}
  ];S.surveyLandmarks=[];
  const bar=play('bar',{mode:'bed',loop:true,g:.37});
  const patrons=play('lw_market',{x:-4,z:-15,loop:true,g:.22,ref:3.8,wet:.26,rate:.92});
  const cab=play('cab',{...MAIN,loop:true,mode:'poi',g:1.6,ref:5,wet:.30});
  const radio=play('tapehiss',{...RADIO,loop:true,g:.55,ref:3.3,wet:.17,rate:.85});
  const machine=play('ball',{...TRAIN,loop:true,mode:'poi',g:.42,ref:3.7,wet:.18,rate:.70});
  const sl={x:0,z:-3.2,g:1.35},aside={fix:true,x:.14,z:-.76,g:1.42,ref:2,wet:.05};
  let roomT=now()+3,radioT=now()+2,trainT=now()+2.9,free=false,exploring=true;
  const offerArcade=proximityHint();
  const journal=(id,title,line)=>{if(world.discoveries.includes(id))return;world.discoveries.push(id);const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
  const mover=navigateMap(map,{free:()=>free,speed:3.3,onZone:z=>{S.area=world.area=z.name;PB.setRoom(...z.room);bar.fade(z.name==='Slater’s main hall'?.54:z.name==='Receiver alcove'?.06:.22,.35);patrons.fade(z.name==='Receiver alcove'?.04:.22,.3);}});
  tick((dt,t)=>{
    S.surveyLandmarks=exploring&&free&&S.mode==='walk'?surveyLandmarks:[];
    if(!exploring||!free||S.mode!=='walk')return;
    if(PB.focus<.14&&!PB.zoomOn){
      if(t>roomT){
        roomT=t+rnd(7,16);
        const right=roomT%2>1;
        // Two other machines have their own players. No second ball,
        // flipper or serve bell can intrude on a live exchange.
        fx(right?'tray_token':'cabinet_jog',{x:right?3.8:-4.7,z:right?-13.7:-16.6,y:-.45,g:.51,ref:3.8,wet:.24});
      }
      if(!world.radio&&t>radioT){radioT=t+rnd(5,7);fx('chain',{...RADIO,g:.44,ref:4.2,wet:.15,rate:1.18});}
      if(!world.training&&t>trainT){trainT=t+rnd(3.2,4.6);fx('ping',{...TRAIN,g:.6,ref:4.2,wet:.22});}
    }
    const r=rel(RADIO.x,RADIO.z).d,e=rel(TRAIN.x,TRAIN.z).d;
    world.near=!world.radio&&r<3.2&&map.sight(me,RADIO)?'radio':!world.training&&e<3.2&&map.sight(me,TRAIN)?'training':null;
    if(offerArcade(world.near))bark('da_near');
  });
  S.replayAction=()=>{if(S.mode!=='walk')return;if(world.near){bark('da_near');return;}const p=map.route(MAIN),z=rel(p.x,p.z);bark(Math.abs(z.a)<.4?'hf':Math.abs(z.a)>2.3?'hb':z.a<0?'hl':'hr');};
  await wait(.37);fx('coins',{x:3,z:-15,g:.28,ref:4.5});await wait(.44);later('nm_arcade_arrival',10);
  // Both machines use the same track. A bank shot contacts the opposite
  // rail before crossing the table. Only the final bell is a hit cue.
  async function incoming({side,curve,travel,practice=false,assisted=false},requested){
    clearInput();
    const start=now(),at=start+travel;
    const early=practice?.25:.30;
    const grace=(practice?.70:assisted?.78:.55)*soft();
    const ctx=world.serve={curve,practice,assisted,travel,stage:'launch'};
    const ball=play('ball',{x:0,z:-3.78,y:-.52,loop:true,mode:'poi',g:1,ref:3,wet:.08,rate:.87});
    fx('smack',{x:0,z:-3.72,y:-.52,g:.78,mode:'poi',wet:.12,rate:.93});
    ball.speed(1.48,travel*.58);
    let hit=null,cushion=null,bell=null,bellAt=0;
    const off=tick((dt,t)=>{
      const k=clamp((t-start)/travel,0,1),edge=.43;
      const x=curve?(k<edge?-k/edge:-1+2*(k-edge)/(1-edge)):k;
      ball.x=side*1.31*x;ball.z=-3.78+3.6*k;
      if(curve&&k>=edge&&!cushion){
        ctx.stage='bank';
        cushion=fx('cabinet_bank',{x:-side*1.31,z:-2.23,y:-.51,g:.81,mode:'poi',ref:3.6,wet:.068});
      }
      if(k>=1&&!bell){
        ctx.stage='contact';bellAt=t;ball.g=.11;
        bell=fx('ping',{x:side*1.32,z:-.18,y:-.24,g:1.17,mode:'poi',wet:.055,invariant:true});
      }
    });
    try{
      return await until(()=>{
        if(requested()){
          bell?.stop(.048);cushion?.stop(.05);ctx.stage='repeat';return 'repeat';
        }
        const press=take('LR'),t=now();
        if(press&&!hit){
          if(press.t<at-early){
            fx('cabinet_bank',{fix:true,x:press.k==='L'?-.87:.87,z:-.46,g:.39,wet:.06,rate:1.17});
          }else hit=press;
        }
        // Buffer one slightly early press. Never cut off the side cue,
        // never reward pressing both, and time the window from the actual
        // bell even if a slow animation frame delayed the arrival.
        if(!bell||t<bellAt+.082)return false;
        if(hit){ctx.stage='return';return hit;}
        if(t>bellAt+grace){ctx.stage='miss';return 'late';}
        return false;
      });
    }finally{off();ball.stop(.037);}
  }
  async function sendBack(side,travel){
    const start=now(),duration=travel*.42;
    const ball=play('ball',{x:side*1.31,z:-.19,y:-.52,loop:true,mode:'poi',g:.87,ref:3,wet:.09,rate:1.57});
    ball.speed(1.08,duration*.63);
    const off=tick((dt,t)=>{
      const k=clamp((t-start)/duration,0,1);
      ball.x=side*1.31*(1-k);ball.z=-.18-3.6*k;
    });
    try{await wait(duration);}finally{off();ball.stop(.036);}
  }
  async function training(){
    const old={x:me.x,z:me.z,h:me.h},oldReplay=S.replayAction;let helpRequested=false;
    radio.fade(.04,.2);cab.fade(.08,.2);machine.stop(.12);bar.fade(.06,.25);patrons.fade(.025,.25);
    await say('dm_arcade_machine',{fix:true,x:.8,z:-1.1,g:1.35},{gap:.10});
    await say('dm_arcade_machine_reply',null,{gap:.06});
    PB.map=null;put(0,0);await stand([.62,.28,3800,.022],[-5,5,-7,4],{high:2.8,surface:'wood'});mode('pong');S.aid='dm_arcade_machine';world.phase='cabinet-practice';
    S.replayAction=()=>{if(S.mode==='pong')helpRequested=true;};
    const repeatPractice=async()=>{helpRequested=false;mode('none');await say('dm_arcade_machine',null,{gap:.035});mode('pong');};
    for(let attempt=0;attempt<2;){
      if(helpRequested)await repeatPractice();
      const side=attempt===0?1:-1;
      const res=await incoming({side,curve:attempt===1,practice:true,travel:1.85*pace()},()=>helpRequested);
      if(res==='repeat'){await repeatPractice();continue;}
      attempt++;
      if(res!=='late'&&(res.k==='L'?-1:1)===side){world.practiceHits++;fx('smack',{x:side*1.19,z:-.21,y:-.42,g:1.16,mode:'poi',wet:.08});}
      else me_('lose',.37);
      await wait(.52);
    }
    mode('none');S.replayAction=oldReplay;put(old.x,old.z,old.h);await prep(map);into(map);PB.setRoom(...map.zone(me.x,me.z).room);
    world.training=true;journal('arcade-training-cabinet','The old cabinet','dm_arcade_machine');
    radio.fade(.55,.3);cab.fade(1.6,.3);bar.fade(.22,.3);patrons.fade(.22,.3);world.phase='explore';
  }
  while(true){
    free=true;world.phase='explore';S.surveyLandmarks=surveyLandmarks;setConfirmGoal(MAIN,2.1,'dr_arcade_gate');S.aid='nm_arcade_arrival';mode('walk');
    const cue=routeCue(map,MAIN,cab);const reason=await until(()=>confirmArrival(MAIN,2.1,map,'dr_arcade_gate')?'arrived':take('I')&&world.near?world.near:false);cue();
    free=false;mode('none');for(const src of PB.srcs)if(src.n==='v_da_near'||(src.n==='ping'&&src.x===TRAIN.x&&src.z===TRAIN.z))src.stop(.08);
    if(reason==='arrived'){const v=[...PB.srcs].find(s=>s.n==='v_dr_arcade_gate'&&liveVoice(s));if(v)await until(()=>!liveVoice(v));break;}
    if(reason==='radio'){
      radio.fade(.12,.15);fx('clunk',{...RADIO,g:.47,ref:3,wet:.05});await wait(.34);
      await say('nm_arcade_radio',{...RADIO,g:1.5,ref:5,wet:.03},{gap:.22});
      // This is corroboration only if the player genuinely found the other signal.
      world.radioCorroboration=store.get('marketService',false);
      await say(world.radioCorroboration?'nm_arcade_radio_known':'nm_arcade_radio_unknown',null,{gap:.07});
      await wait(.18);fx('clunk',{...RADIO,g:.30,ref:3,wet:.05});await say('n3m_arcade_latch',{...RADIO,g:1.48,ref:5,wet:.03},{gap:.14});
      world.latchHeard=true;store.set('epic.arcade.latchHeard',true);
      world.radio=true;store.set('arcadeBroadcast',true);journal('arcade-patrol-receiver','The patrol receiver','nm_arcade_radio');me_('good',.20);
    }else await training();
  }
  free=false;exploring=false;S.surveyLandmarks=[];mover();S.replayAction=null;S.nav=null;S.goal=null;PB.map=null;radio.stop(.22);machine.stop(.22);
  put(0,0);await stand([.65,.27,4200,.015],[-11,11,-8,4.5],{high:3.8,surface:'wood'});bar.fade(.64,.35);cab.x=5;cab.z=3;cab.fade(.48,.3);patrons.x=-4;patrons.z=2;patrons.fade(.20,.25);world.phase='challenge';world.near=null;
  if(!world.training&&!world.radio)await say('nm_arcade_hello',{x:-2,z:-4,g:1.5},{gap:.03});
  const pocket={fix:true,x:.49,z:-.64,y:-.67,g:.45,mode:'poi',wet:.08};
  fx('tray_token',{x:2.8,z:-3.9,y:-.73,g:.42,wet:.29});await wait(.43);
  // Slater knows Shaun. Give the question a chance to land.
  await say(S.saved?'a2s':'nm_mid_arcade_left',{...sl,x:-.21,z:-1.79,g:1.19,wet:.093},{gap:S.saved?.34:.67});
  fx('cloth',pocket);await wait(.259);
  await say(S.saved?'nr_hand_back':'nr_missing_him',null,{gap:S.saved?.31:.67});
  await say('a3',null,{gap:.26});
  // He takes you out of the crowd's hearing before he answers.
  bar.fade(.34,.8);patrons.fade(.09,.8);await strides(4,{surface:'wood',beside:{x:-1.2,z:-1.1}});await wait(.25);
  // The showman's voice drops into a private aside. The actual game provides
  // cover for the dangerous knowledge he is about to give the player.
  cab.fade(.12,.18);bar.fade(.28,.24);patrons.fade(.06,.25);
  await say('nm_arcade_cover',aside,{gap:.20});await strides(3,{surface:'wood',beside:{x:1.0,z:-1.4}});
  cab.fade(.44,.35);bar.fade(.58,.35);patrons.fade(.16,.23);
  await say('a4',sl,{gap:.05});
  fx('tray_token',{...pocket,g:.84});await wait(.62);
  fx('cabinet_load',{x:-.42,z:-.74,y:-.62,g:.87,wet:.07,mode:'poi'});await wait(.57);
  mode('pong');cab.x=0;cab.z=-7;cab.fade(.26,.2);bar.fade(.28,.2);patrons.fade(.07,.23);
  let you=0,him=0,T=1.75*pace(),n=0,curvedWarning=false,helpRequested=false,misses=0;
  let promisedCurve=false,kindness=false;
  const N=5;S.aid='a4';
  S.replayAction=()=>{if(S.mode==='pong')helpRequested=true;};
  const repeatPong=async()=>{
    helpRequested=false;mode('none');
    await say('a4',sl,{gap:.035});mode('pong');
  };
  while(you<N&&him<N){
    // The first point establishes the rhythm. After consecutive losses a
    // slower, straight serve offers a way back without changing the score.
    let need_=you||him?2:3,alive=true;
    while(need_>0&&alive){
      const side=Math.random()<.5?-1:1;
      const assisted=misses>=2&&need_===2;
      const curve=!assisted&&(promisedCurve||(you===4&&need_===2)||(you>=2&&Math.random()<.45));
      promisedCurve=false;
      const travel=assisted?1.97*pace():T;
      const serve={side,curve,travel,assisted};
      const tense=curve||you>=N-1||him>=N-1;
      world.rallyHush=tense;cab.fade(tense?.095:.17,.16);bar.fade(tense?.125:.24,.16);patrons.fade(tense?.026:.065,.16);
      let p;
      do{
        if(helpRequested)await repeatPong();
        p=await incoming(serve,()=>helpRequested);
      }while(p==='repeat');
      n++;world.coverExchanges=n;
      if(p!=='late'&&(p.k==='L'?-1:1)===side){
        need_--;
        fx('smack',{x:side*1.19,z:-.21,y:-.42,g:1.16,mode:'poi',wet:.08,rate:1+Math.min(n*.012,.15)});
        await sendBack(side,travel);
      }else{
        alive=false;
        if(p!=='late')fx('cabinet_bank',{fix:true,x:-side*.82,z:-.38,g:.51,rate:1.13,wet:.05});
        fx('lose',{x:side*1.21,z:.4,y:-.91,g:.91,wet:.12,mode:'poi'});
      }
    }
    if(alive){
      you++;misses=0;me_('point',.42);T=Math.max(.85*pace(),T*.87);
    }else{
      him++;misses++;T=Math.min(1.75*pace(),T*1.12);
    }
    world.score={you,him};
    if(you>=N||him>=N)break;
    // Slater talks between real points, out of earshot of the room. The
    // transfer stamp belongs here, while the player still needs the cover.
    const asideLine=you+him===3&&store.get('epic.flood.docket',false)?'nm_arcade_docket':null;
    if(asideLine){
      mode('none');cab.fade(.37,.24);bar.fade(.39,.24);patrons.fade(.14,.25);
      {
        fx('ep_archive_paper',{fix:true,x:.46,z:-.67,g:.56,wet:.05});
        await wait(.46);world.docketRead=true;
        // He has to feel the seal with his thumb to read it.
        const current=world;
        wait(1.68).then(()=>{
          if(S.world===current&&S.mode==='none')fx('docket_touch',{...pocket,g:.51});
        },()=>{});
      }
      await say(asideLine,aside,{gap:.12,skip:false});
      cab.fade(.17,.22);bar.fade(.24,.22);patrons.fade(.065,.22);
    }
    // Don't stack incidental point banter on a clue. The warning about
    // the first curve is always given before a curve is allowed.
    let comment=null;
    if(you===2&&!curvedWarning){curvedWarning=promisedCurve=true;comment='as';}
    else if(!asideLine&&!alive&&misses>=2&&!kindness){
      // The next point actually starts slower, on a straight line.
      kindness=true;comment='ab2';
    }else if(!asideLine&&!alive&&him===1)comment='ab3';
    if(comment){
      mode('none');await say(comment,sl,{gap:.085,skip:false});
    }
    if(S.mode!=='pong')mode('pong');
    await wait(alive?.16:.32);
  }
  mode('none');S.replayAction=null;world.phase='result';cab.fade(.44,.3);bar.fade(.65,.4);patrons.fade(.21,.3);
  // On a loss, the missed ball has already fallen under the table.
  // The pawl in the token drawer is what fails to release this time.
  if(you>=N){
    me_('win',.49);await wait(.36);
    fx('applause',{x:-3.41,z:-4.81,g:.37,wet:.32});await wait(.53);
  }else{
    await wait(.56);fx('cabinet_jam',{...pocket,g:.88});await wait(1.12);
  }
  // Both possible results deliver the same essential lead, but the
  // earned response and optional perfect-match tape are genuinely different.
  cab.fade(.15,.25);bar.fade(.32,.28);patrons.fade(.07,.26);
  await say(you>=N?'nm_arcade_won':'nm_arcade_lost',aside,{gap:.16});store.set('slaterLead',true);
  if(you>=N&&him<=1&&!store.get('tapes',[]).includes(2)){
    fx('cabinet_load',{x:.38,z:-.94,y:-.94,g:.60,wet:.07});await wait(.47);
    await say('at',aside,{gap:.218});await tape(2);
  }else if(you<N){
    fx('cabinet_jog',{...pocket,g:.74});await wait(.824);
  }
  // You leave by yourself, towards the church bell outside. He calls after you when you reach the door.
  await walkTo({rects:[[-3,3,-9,2],[-1.5,8,-13,-8],[5,8,-21,-12]],zones:[
      {name:'Arcade stairs',test:(x,z)=>z<-12,surface:'metal',stepWet:.3,room:[.9,.36,4800,.012]},{name:"Slater's back room",test:()=>true,surface:'wood',stepWet:.15,room:[.5,.2,3200,.016]}],
    start:{x:0,z:.8},goal:{x:6.5,z:-19.4},sound:'ep_bell_air',every:4.2,soundGain:1.2});
  // The street door at the top. The church bell is louder than its hinges.
  await easeDoor({near:{room:[.9,.36,4800,.012],surface:'metal'},far:{room:[1.5,.3,3600,.05],surface:'stone',deep:18},mat:'wood',posts:[{x:-4,z:-7},{x:4,z:-10}],
    manners:['whistle_f'],cover:{sound:'ep_bell_air',x:2,z:-16,y:6,g:2.6,ref:12,ring:3.4,every:[6.4,7.6]},hint:'nr_door_ease',aid:'nr_door_ease'});
  await stand([.9,.36,4800,.012],[-2.5,2.5,-2,4.5],{high:3.4,surface:'metal'});
  await say('nm_arcade_vault',{x:-1.4,z:2.6,g:1.45,wet:.2},{gap:.3});
  PB.duck(.25,.45);cab.fade(.08,.25);bar.fade(.12,.40);patrons.fade(.025,.25);await wait(.43);
  await say('a6',{x:-1.4,z:3.2,g:1.5,wet:.2},{gap:.36});
  fx('cloth',{...pocket,g:.48});await wait(.234);silence(.6);PB.duck(1);await wait(.62);
} });

// ------------------------------------------------------------------ 4. the lantern house
const BOOTS = ['boot0', 'boot1', 'boot2', 'boot3', 'boot4'];
SC.push({ name: 'The Lantern House', need: () => ['v_n5m_lantern_help','ns3_screen_latch',
  ...V(/^nr_watch_/),
  'warden_turn','warden_keys0','warden_keys1','warden_keys2','pebble_pouch','bolt_toss','catch_breath',...V('l3','l4','lc','lcr','lh1','lh2','lh3',/^nm_church_/,/^n3m_church_/,/^h[lrbf]$/,'dr_lantern_gate','lw_churchIntro','lw_churchBonus','lw_churchEmpty','da_near'), ...BOOTS, 'lw_church','lw_creak','lw_throw','step0', 'step1', 'step2', 'step3', 'step4', 'nave', 'bell0', 'bell1', 'bell2', 'heart', 'baton', 'creak', 'doorc', 'chain', 'good', 'woosh','bump','zin','zout','ok','coins','lw_vault','wind','no','breath','clunk','ns3_brass_key','ns3_shutter_slide'], async go() {
  // The church door opens into a safe, echoing vestibule. Branches are
  // walkable and return to the processional gate; no optional pickup is required.
  PB.setRoom(2.8,.67,2700,.047);put(0,2);
  const GATE={x:0,z:-15},STAIR={x:-10,z:-7},CHAPEL={x:10,z:-9},LANDING={x:-12,z:-23};
  const entryRects=[[-4,4,-4,5],[-4,4,-11,-3],[-13,-3,-10,-4],[3,13,-12,-5],[-7,7,-19,-10]],entryZones=[
    {test:(x,z)=>x<-7&&z<-10,name:'Lower service passage',room:[.57,.59,1800,.019],stepWet:.82,rate:.82},
    {test:(x,z)=>x<-4,name:'Service stair',room:[.72,.42,2100,.025],rate:1.08,stepWet:.66},
    {test:(x,z)=>x>4,name:'Candle chapel',room:[3.35,.78,2400,.051],rate:.85,stepWet:.84},
    {test:(x,z)=>z<-10,name:'Processional gate',room:[3.9,.85,2500,.06],rate:.94,stepWet:.80},
    {test:()=>true,name:'Vestibule',room:[2.8,.67,2700,.047],rate:.94,stepWet:.61}
  ];const entryMap=acousticMap(entryRects,entryZones);PB.map=entryMap;await arrive('nave-porch',{rects:entryRects});
  const world=S.world={part:'lantern-house',area:'Vestibule',phase:'vestibule',near:null,cache:false,chapel:false,chapelPealUsed:false,peals:0,discoveries:[],throws:0,ringing:false,distracted:false,guards:[],throwCount:0,heardCount:0,bonus:store.get('marketAid',false),serviceOpen:false,serviceUsed:false,serviceAttempts:0,serviceCueReady:false,hasKey:store.get('epic.market.worksKey',false),hasLatchIntel:store.get('epic.arcade.latchHeard',false)};
  const surveyLandmarks=[
    {id:'lantern-stair-cache',title:store.get('marketService',false)?'Service stair mentioned by receiver':'Something moving below a stair',...STAIR,get found(){return world.cache;}},
    {id:'lantern-chapel-confession',title:'A little bell off the entrance',...CHAPEL,get found(){return world.chapel;}}
  ];S.surveyLandmarks=[];
  const vestibuleBed=play('nave',{mode:'bed',loop:true,g:.12});
  const hum=play('lw_church',{...GATE,y:9,loop:true,mode:'poi',g:.91,ref:6,wet:.78});
  const stairAir=play('lw_vault',{...STAIR,loop:true,g:.42,ref:3.5,wet:.45,rate:.88});
  const chapelWind=play('wind',{...CHAPEL,loop:true,g:.3,ref:4,wet:.8,rate:.93});
  let free=false,entry=true,stairAt=now()+3,chapelAt=now()+6,gateAt=now()+1.4,landingAt=now()+2.1;
  const offerLanding=proximityHint();
  let landingAir=null;
  // The way below is worked out while you look round, so that opening it never holds the game up.
  const opened=[...entryRects,[-13,-8,-20,-8],[-15,-8,-26,-18]],openedPlace={rects:opened};
  PB.acoustics?.ready('nave-porch',openedPlace)?.catch?.(()=>{});
  function openService(){
    if(world.serviceOpen)return;world.serviceOpen=true;
    Object.assign(entryMap,acousticMap(opened,entryZones));PB.acoustics?.enter('nave-porch',openedPlace);
    surveyLandmarks.push({id:'lantern-service-landing',title:'A chain rattling below the service stair',...LANDING,get found(){return world.serviceUsed;}});
    landingAir=play('lw_vault',{...LANDING,loop:true,mode:'poi',g:.38,ref:4.1,wet:.48,rate:.70});
  }
  const journal=(id,title,line)=>{if(world.discoveries.includes(id))return;world.discoveries.push(id);const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
  const move=navigateMap(entryMap,{free:()=>free,speed:3.1,onZone:z=>{world.area=S.area=z.name;PB.setRoom(...z.room);vestibuleBed.fade(z.name==='Service stair'||z.name==='Lower service passage'?.045:z.name==='Candle chapel'?.12:.16,.6);}});
  tick((dt,t)=>{
    S.surveyLandmarks=entry&&free&&S.mode==='walk'?surveyLandmarks:[];
    if(!entry||!free||S.mode!=='walk')return;
    const r=rel(STAIR.x,STAIR.z).d,c=rel(CHAPEL.x,CHAPEL.z).d;
    world.near=world.serviceOpen&&!world.serviceUsed&&rel(LANDING.x,LANDING.z).d<2.5&&entryMap.sight(me,LANDING)?'service':!world.cache&&r<3.3&&entryMap.sight(me,STAIR)?'cache':!world.chapel&&c<3.3&&entryMap.sight(me,CHAPEL)?'chapel':null;
    if(PB.focus<.15&&!PB.zoomOn){
      if(world.serviceOpen&&!world.serviceUsed&&t>landingAt){landingAt=t+rnd(3.2,5.5);if(rel(LANDING.x,LANDING.z).d<24)fx('chain',{...LANDING,mode:'poi',g:1,ref:6.5,wet:.35,guide:true,rate:.84});}
      if(t>gateAt){gateAt=t+rnd(5.0,8.5);fx('bell0',{...GATE,y:8,mode:'poi',g:.83,ref:6,wet:.7});}
      if(t>stairAt&&!world.cache){stairAt=t+rnd(4.2,7.6);fx('pebble_pouch',{...STAIR,mode:'poi',g:.92,ref:5,wet:.29,guide:true});}
      if(t>chapelAt&&!world.chapel){chapelAt=t+rnd(8.0,12.1);fx('bell2',{...CHAPEL,y:2,mode:'poi',g:.47,ref:4,wet:.8});}
    }
    if(offerLanding(world.near))bark('da_near');
  });
  S.replayAction=()=>{if(world.near){bark('da_near');return;}const p=entryMap.route(GATE),z=rel(p.x,p.z);bark(Math.abs(z.a)<.4?'hf':Math.abs(z.a)>2.3?'hb':z.a<0?'hl':'hr');};
  fx('creak',{x:0,z:1.5,g:.52,wet:.7});await wait(.56);fx('bell0',{...GATE,y:8,mode:'poi',g:.48,ref:6,wet:.86});await wait(.98);
  later('nm_church_entry',9);
  function clearServiceSounds(){
    for(const src of PB.srcs)if(/^bell[012]$/.test(src.n))src.stop(.8);else if(src.n==='clunk'||src.n==='chain')src.stop(.08);
  }
  async function serviceLatch(){
    // Stand at the genuine landing. Timing is learnable, not a silent timer:
    // the bell sounds, then a single key knock or two chain knocks. A wrong
    // or early press is just a retry. Right/Return is always available.
    S.goal=null;S.nav=null;S.surveyLandmarks=[];world.near=null;world.phase='service-latch';
    landingAir?.fade(.07,.26);hum.fade(.16,.25);vestibuleBed.fade(.035,.24);clearServiceSounds();
    const line=world.hasKey?'n3m_church_latch_key':world.hasLatchIntel?'n3m_church_latch_radio':'n3m_church_latch_blind';
    await say(line,null,{gap:.08,skip:false});
    let repeat=false,success=false,leave=false;
    const oldReplay=S.replayAction;S.replayAction=()=>{repeat=true;};
    S.choiceKind='lantern-service';
    const clearCue=(keepBell=false)=>{world.serviceCueReady=false;if(!keepBell)clearServiceSounds();clearInput();};
    const cueCaption=text=>{if(S.caps){const cap=$('cap');cap.textContent=text;delete cap.dataset.id;}};
    const resumeChoice=()=>{if(S.mode!=='choice')mode('choice',['Lift latch','Return to gate']);};
    try{
      while(!success&&!leave){
        resumeChoice();world.serviceCueReady=false;cueCaption('Bell ringing. Wait for the latch knock.');
        const count=world.hasKey?1:2;
        const cover=fx('bell0',{...LANDING,y:7,g:1.04,ref:7,wet:.56,mode:'poi',invariant:true});
        // The bell rings for eleven seconds and covers the latch for the first five and a half. Reserve the
        // measured 1.55s shutter plus key lead and a frame/audio tail margin.
        const maskLimit=now()+Math.min(cover.dur,5.58)-(1.55+.26+.12);
        const watch=(duration,ready=false)=>until(()=>{
          if(repeat)return 'repeat';
          if(take('R'))return 'leave';
          if(take('L'))return ready&&now()<=maskLimit?'success':'early';
          return false;
        },duration);
        let result=await watch(.74);
        for(let i=0;!result&&i<count;i++){
          fx('clunk',{...LANDING,x:LANDING.x+(i===0?-.45:.35),g:.96,ref:4,wet:.14,rate:.98+i*.08,mode:'poi',invariant:true});
          if(i===count-1){world.serviceCueReady=true;cueCaption('Latch ready. Lift now.');result=await watch(Math.max(0,Math.min((world.hasKey?2.0:1.55)*soft(),maskLimit-now())),true);}
          else{cueCaption('First knock. Wait for the second.');result=await watch(.57);}
        }
        clearCue(result==='success');
        if(result==='success'){success=true;world.serviceUsed=true;world.serviceAttempts++;break;}
        if(result==='leave'){leave=true;break;}
        if(result==='repeat'){repeat=false;mode('none');await say(line,null,{gap:.08,skip:false});continue;}
        world.serviceAttempts++;me_('no',.22);
        // Slow enough for the cue and response to be heard as distinct
        // events; no lethal outcome and no repeat narration by default.
        cueCaption('Wait for the next bell.');
        const rest=await watch(.43);if(rest==='leave')leave=true;else if(rest==='repeat'){repeat=false;mode('none');await say(line,null,{gap:.08,skip:false});}
      }
    }finally{clearCue(success);S.choiceKind=null;S.replayAction=oldReplay;mode('none');caption('');}
    if(success){
      fx(world.hasKey?'ns3_brass_key':'chain',{...LANDING,g:.82,ref:4,wet:.20});
      // Schedule the shutter against the audio clock now; a later visual
      // frame cannot postpone it until after the cover has died.
      const slide=fx('ns3_shutter_slide',{...LANDING,g:.70,ref:4,wet:.30,at:now()+.26});await wait(.26+slide.dur+.06);clearServiceSounds();
      store.set('epic.lantern.serviceUsed',true);await say('n3m_church_latch_success',null,{gap:.12});return true;
    }
    landingAir?.fade(.38,.24);hum.fade(.91,.25);await say('n3m_church_latch_exit',null,{gap:.07});return false;
  }
  while(true){
    free=true;S.surveyLandmarks=surveyLandmarks;setConfirmGoal(GATE,1.8,'dr_lantern_gate');S.aid='nm_church_entry';mode('walk');
    const cue=routeCue(entryMap,GATE,hum);
    const why=await until(()=>confirmArrival(GATE,1.8,entryMap,'dr_lantern_gate')?'gate':take('I')&&world.near?world.near:false);cue();
    free=false;mode('none');for(const src of PB.srcs)if(src.n==='v_da_near')src.stop(.08);
    if(why==='gate')break;
    if(why==='service'){if(await serviceLatch())break;world.phase='vestibule';continue;}
    if(why==='cache'){
      stairAir.fade(.075,.2);
      const line=store.get('marketService',false)?'nm_church_cache_known':'nm_church_cache_unknown';
      fx('creak',{...STAIR,g:.48,ref:4,wet:.20});await wait(.38);
      await say(line,null,{gap:.12});fx('pebble_pouch',{fix:true,x:.35,z:-.45,g:.82,wet:.08});
      world.cache=true;me_('good',.20);journal('lantern-stair-cache','A service stair cache',line);
      await say('n3m_church_passage',null,{gap:.12});fx('chain',{...STAIR,g:.58,ref:4,wet:.32});openService();
    }else{
      chapelWind.fade(.07,.2);vestibuleBed.fade(.035,.35);await wait(.37);
      await say('nm_church_chapel',{...CHAPEL,g:1.65,ref:6,wet:.22},{gap:.29});
      await say('nm_church_chapel_ack',null,{gap:.15});
      world.chapel=true;me_('good',.12);journal('lantern-chapel-confession','A quiet confession','nm_church_chapel');
    }
  }
  entry=false;free=false;S.surveyLandmarks=[];move();S.goal=null;S.nav=null;S.replayAction=null;PB.map=null;hum.stop(.27);stairAir.stop(.22);chapelWind.stop(.24);landingAir?.stop(.22);for(const src of PB.srcs)if(/^bell[012]$/.test(src.n))src.stop(.14);
  put(0,world.serviceUsed?-14.2:0);await arrive('nave-patrol');world.phase='threshold';world.near=null;S.area=world.area=world.serviceUsed?'Great nave':'Entrance gallery';
  PB.setRoom(4.2,.85,2600,.06);vestibuleBed.fade(.20,.45);play('lw_church',{x:4,z:-17,y:9,loop:true,g:.24,ref:9,wet:.9});play('lw_church',{x:-6,z:-43,y:7,loop:true,g:.19,ref:7,wet:.8,rate:.94});
  fx('chain',{x:0,z:-2,g:.52,wet:.53});await wait(.72);
  await say('nm_church_threshold',null,{gap:.11});await say('lw_churchIntro',null,{gap:.04});
  if(store.get('marketAid',false))await say('lw_churchBonus',null,{gap:.03});
  if(world.cache){me_('pebble_pouch',.55);await say('nm_church_cache_payoff',null,{gap:.04});}
  // The sanctuary closes around us as the first patrol is heard.
  await wait(.46);
  const END=-59;
  const sections=[
    {z:0,x:0,bell:{x:-3,z:-9,y:5}, room:[1.12,.37,2900,.021],rate:1.12},
    {z:-14,x:0,bell:{x:0,z:-26,y:13},room:[4.2,.85,2600,.06],rate:.88},
    {z:-35,x:5,bell:{x:7,z:-44,y:7}, room:[2.4,.52,2300,.038],rate:1.03},
    {z:-49,x:-3,bell:{x:-3,z:-54,y:4},room:[.87,.35,1900,.018],rate:.94}
  ];
  let section=world.serviceUsed?1:0,BELL=sections[section].bell; PB.setRoom(...sections[section].room);
  const W=[
    {z:-11,x:-5,v:1.25,r:6,stride:.753,phase:.11,rate:1.014},
    {z:-29,x:5,v:-1.4,r:6,stride:.791,phase:.49,rate:.965},
    {z:-47,x:7,v:1.1,r:8,stride:.725,phase:.25,rate:.91}
  ].map((w,i)=>({...w,id:i,baseZ:w.z,startX:w.x,startV:w.v,state:'patrol',
    target:null,until:0,step:w.phase,plant:0,keys:1.33+i*.57,facing:w.v>0?Math.PI/2:-Math.PI/2}));
  // One whistles, one talks to himself, one hums. You only ever have the nearest two in earshot.
  W.forEach((w,i)=>w.own=manner(w,['whistle_h',['mutter_b','hum_b','radio_b'],'hum_a'][i],{reach:21,first:[.4,2,3][i]}));
  let ringing=false,veil=0,loud=0,warned=false,caught=false,warnT=0,busy=false;
  let throws=(store.get('marketAid',false)?3:2)+(world.cache?1:0);
  let distraction=0,throwAt=0,creakAt=5,suspectUntil=0,emptySpoken=false,helping=false,stone=null;
  let time=0,remaining=.06,foot=0,check=world.serviceUsed?-14:0,beat=0,idle=1,plantAt=-1;
  let chatVoice=null,alertGuard=null,alarm=null,impactGuard=null,lastBell=0,braking=false;
  let cutOff=false,replyUntil=-1;
  Object.assign(world,{area:world.serviceUsed?'Great nave':'Entrance gallery',phase:'patrol',throws,
    ringing:false,distracted:false,guards:[],throwCount:0,heardCount:0});
  const distance=w=>Math.hypot(w.z-me.z,w.x-me.x);
  const near=()=>W.reduce((a,b)=>distance(a)<distance(b)?a:b);
  // The middle beat is the second warden's. Never swap the two voices
  // just because the player overtook one of them. A reply, a warning
  // and a scuff should all come from the same moving body.
  function guardCall(w,line,opts){
    const voice=bark(line,{x:w.x,z:w.z,facing:w,...opts});
    if(!voice.dead&&voice.dur)w.voice=voice;
    return voice;
  }
  function watchPair(){
    const first=distance(W[0])<=distance(W[2])?W[0]:W[2];
    const pair=world.serviceUsed?['nr_watch_post','nr_watch_turn']:['l3','l4'];
    return [[first,pair[0]],[W[1],pair[1]]];
  }
  const done=()=>me.z<=END;
  const waitNave=(seconds,early=()=>false)=>{
    const end=time+seconds;
    return until(()=>!helping&&(caught||done()||early()||time>=end));
  };
  const strike=(index,gain)=>{
    lastBell=index;
    return play('bell'+index,{...BELL,g:gain,ref:10.2,wet:.37,mode:'poi',priority:'critical',invariant:true});
  };
  const brake=()=>fx('ns3_screen_latch',{...BELL,g:1.47,ref:12,wet:.064,mode:'poi',priority:'critical',invariant:true});
  function turn(w,g=.82){
    fx('warden_turn',{mode:'poi',x:w.x,z:w.z,y:-.42,g,ref:5.8,wet:.28,rate:w.rate});
    w.step=.27;w.keys=time+.56;
  }
  function walkGuard(w,dt){
    const px=w.x,pz=w.z;
    if(w.target&&time>=w.until){w.target=null;w.state='returning';turn(w,w===impactGuard?.67:.42);}
    if(w.target){
      const dx=w.target.x-w.x,dz=w.target.z-w.z,d=Math.hypot(dx,dz);
      if(d>.2){const k=Math.min(d,dt*(w.state==='investigate'?2.73:2.14))/d;w.x+=dx*k;w.z+=dz*k;}
    }else if(w.state==='returning'){
      const dz=w.baseZ-w.z;
      if(Math.abs(dz)<.15){w.z=w.baseZ;w.state='patrol';}
      else w.z+=Math.sign(dz)*Math.min(Math.abs(dz),dt*1.6);
    }else{
      w.x+=w.v*dt;
      if(Math.abs(w.x)>w.r){w.v*=-1;w.x=Math.sign(w.x)*w.r;}
    }
    if(w.voice){
      if(w.voice.dead||w.voice.stopping)w.voice=null;
      else{w.voice.x=w.x;w.voice.z=w.z;}
    }
    const travel=Math.hypot(w.x-px,w.z-pz);
    if(w.react&&w.target)turnTo(w,Math.atan2(w.target.x-w.x,w.z-w.target.z),dt);else if(travel>.0005)turnTo(w,Math.atan2(w.x-px,pz-w.z),dt);
    w.step-=travel;
    // A guard at rest makes no footsteps. Stagger the three gaits by
    // distance, leave the quiet patrol further away than the pursuit.
    if(travel>.001&&w.step<=0&&time>=w.plant){
      w.step=(w.target?.87:w.stride)*rnd(.96,1.04);w.plant=time+.26;
      const d=distance(w);
      if(d>23.5)return;
      const at={x:w.x,z:w.z,mode:'poi',ref:4.15,wet:w.target?.26:.44};
      fx(pick(BOOTS),{...at,y:-1.31,g:w.target?.99:.735,rate:w.rate*rnd(.986,1.014)});
      if(time>=w.keys){
        w.keys=time+rnd(6,10);
        fx('warden_keys'+w.id,{...at,y:-.35,g:w.target?.54:.424,wet:.214,rate:w.rate});
      }
    }
  }
  function hearPlayer(){
    warned=true;warnT=time;suspectUntil=time+4.3*soft();world.heardCount++;
    const w=alertGuard=near();w.target={x:me.x,z:me.z};w.until=suspectUntil;w.state='suspicious';for(const g of W)g.own.hush(g===w?6:2.5);
    chatVoice?.stop(.067);turn(w,1.04);me_('catch_breath',.35);
    const line=w.id===1?(world.heardCount%2?'lh2':'nr_watch_there'):(world.heardCount%2?'lh1':'nr_watch_listen');
    alarm=guardCall(w,line,{g:1.92,ref:8,wet:.23,priority:'critical'});
    // A latched press is released for the warning. The player can
    // deliberately risk another step, stop or spend a stone.
    if(latched.has('F'))clearInput();
  }
  function impact(){
    const {guard,at}=stone;
    stone=null;impactGuard=guard;distraction=time+4.4*soft();
    cutOff=!!chatVoice&&!chatVoice.dead&&!chatVoice.stopping;
    if(cutOff)chatVoice.stop(.13);
    world.phase='distraction';guard.target=at;guard.until=distraction;guard.state='investigate';
    fx('lw_throw',{...at,y:-1.21,g:1.26,ref:8.52,wet:.43,mode:'poi'});
    guard.react=time+.245;
    warned=false;loud=0;suspectUntil=0;
  }
  const off=tick(dt=>{
    if(helping||busy)return;
    time+=dt;
    if(stone&&time>=stone.atTime)impact();
    for(const w of W){
      if(w.react&&time>=w.react){
        turn(w);w.react=0;
        if(cutOff&&w===impactGuard&&!ringing){
          // Let the stone land before the guard breaks off. Give the
          // response its own time before the next bell.
          cutOff=false;
          const voice=guardCall(w,w.id===1?'lh2':'lh1',{g:1.59,ref:7.2,wet:.25});
          replyUntil=time+voice.dur+.14;
        }
      }
      if(!w.react)walkGuard(w,dt);
      w.own.tick(time,ringing||!!w.target||!!w.voice);
    }
    if(time>creakAt&&!ringing&&time>=distraction&&PB.focus<.15){
      creakAt=time+rnd(9,16);
      play('lw_creak',{x:me.x+pick([-5,5]),z:me.z-9,y:5,g:.35,ref:4,wet:.68});
    }
    const toss=take('LR');
    if(toss&&time>=throwAt){
      throwAt=time+.7;
      if(ringing||stone||time<distraction)me_('no',.14);
      else if(!throws){
        if(!emptySpoken&&PB.focus<.15){emptySpoken=true;bark('lw_churchEmpty');}
        else me_('no',.14);
      }else{
        const side=toss.k==='L'?-1:1;
        throws--;world.throwCount++;world.phase='throw';
        stone={guard:near(),atTime:time+.35,at:{x:me.x+side*6,z:me.z-3.2}};
        fx('pebble_pouch',{fix:true,x:side*.36,y:-.61,z:-.47,mode:'poi',g:.54,wet:.06});
        fx('bolt_toss',{fix:true,x:side*.63,y:-.16,z:-.82,mode:'poi',g:.45,wet:.11});
      }
    }
    if(time>=distraction&&world.phase==='distraction')world.phase='patrol';
    if(warned&&time>suspectUntil&&!held.F){warned=false;loud=0;}
    const covered=ringing||time<distraction||!!stone;
    if(held.F&&me.z>END&&!caught){
      const oldZ=me.z;
      me.z=Math.max(END,me.z-2.65*dt);
      const j=sections.findLastIndex(v=>me.z<=v.z);
      if(j>=0&&j!==section){
        section=j;S.area=['Entrance gallery','Great nave','Side chapel','Stair gallery'][j];
        world.area=S.area;BELL=sections[j].bell;PB.setRoom(...sections[j].room);
        vestibuleBed.fade(j===1?.19:j===2?.10:.065,.6);
        fx('lw_creak',{x:me.x,z:me.z-.9,g:.24,wet:.45});
      }
      me.x+=(sections[section].x-me.x)*Math.min(1,dt*1.7);
      const moved=oldZ-me.z;
      if(idle>.22)remaining=.055;
      idle=0;remaining-=moved;
      if(remaining<=0&&time>plantAt){
        remaining=rnd(.923,1.019);plantAt=time+.25;foot^=1;
        footstep(foot?1:-1,{surface:section===3?'wood':'stone',g:covered?.78:1.14,
          wet:ringing?.25:.53,rate:sections[section].rate});
      }
      // Risk counts actual uncovered travel. There is a full response
      // interval after the first audible warning before a second mistake.
      if(!covered){
        loud+=moved*(1-clamp((veil-time)/2.8,0,1));
        if(loud>1.11*soft()){
          if(!warned){loud=0;hearPlayer();}
          else if(time-warnT>.96*soft())caught=true;
        }
      }
    }else{idle+=dt;loud=Math.max(0,loud-dt*.78);}
    if(!ringing){
      beat-=dt;
      if(beat<=0){beat=warned?rnd(.66,.83):rnd(1.7,2.87);me_('heart',warned?.23:.09);}
    }
    if(me.z<-14&&check===0)check=-14;
    if(me.z<-35&&check>-35)check=-35;
    if(me.z<-49&&check>-49)check=-49;
    Object.assign(world,{ringing,distracted:time<distraction,throws,throwing:!!stone,warned,checkpoint:check,
      guards:W.map(w=>({x:w.x,z:w.z,state:w.state}))});
  });
  mode('nave');S.aid='n5m_lantern_help';let i=0,joked=false,chat=false;
  // Guidance suspends the whole local action, including the rest of the
  // current peal, a stone still in flight and any remaining cover.
  S.replayAction=()=>{
    if(S.mode!=='nave'||helping||busy||caught)return;
    helping=true;world.repeating=true;clearInput();
    for(const src of PB.srcs)if(/^bell[012]$/.test(src.n))src.stop(.7);
    const v=bark('n5m_lantern_help',{priority:'critical'});
    wait(v.dur+.08).then(()=>{
      if(S.world!==world||S.mode!=='nave')return;
      clearInput();helping=false;world.repeating=false;
      if(ringing&&!braking)strike(lastBell,.9);
      else if(time<distraction&&impactGuard)turn(impactGuard,.67);
      else if(!stone)brake();
    },()=>{helping=false;world.repeating=false;});
  };
  try{
    while(!done()){
      // Slow, a little uneven, and every bell left to ring out: these are the gaps a real one is rung at.
      const patterns=[[2.2,2.35,2.1],[2.3,2.15],[2.15,2.4,2.25],[2.3],[2.1,2.3,2.2],[2.35,2.2],[2.2,2.1,2.4]];
      const extra=world.chapel&&!world.chapelPealUsed&&i===2;
      const group=extra?[...patterns[i%patterns.length],2.3,2.15]:patterns[i%patterns.length],short=group.length===1;
      if(extra)world.chapelPealUsed=true;
      world.peals=i+1;world.pealStrikes=group.length;
      for(let k=0;k<group.length&&!done()&&!caught;k++){
        ringing=true;strike([0,1,2,1,0][k%5],(k===0?1.12:1)*rnd(.88,1.06));
        await waitNave(group[k]);
      }
      if(done())break;
      // The catch says there won't be another stroke. The bell is still ringing and goes on hiding you, less and less, for a few seconds.
      braking=true;brake();await waitNave(.23);braking=false;
      if(done())break;
      ringing=false;loud=0;veil=time+2.8;
      if(!caught){
        const quietFor=[4.2,4.6,5.8,4,6.4,4.8,5.2][i%7];
        const quiet=()=>!warned&&!stone&&time>=distraction;
        // The two people heard are the two actual wardens nearest this
        // pillar. A thrown pebble or an alert cuts their conversation.
        if(i===1&&!chat&&quiet()){
          chat=true;await waitNave(.59,()=>!quiet());
          for(const [w,id] of watchPair()){
            if(caught||done()||!quiet())break;
            chatVoice=guardCall(w,id,{wet:.23,g:1.56,ref:7.3});
            await waitNave(chatVoice.dur+.09,()=>!quiet()||chatVoice.stopping);
          }
        }else if(short&&!joked){joked=true;fx('chain',{...BELL,y:2.6,g:.18,ref:5,wet:.45});}
        if(i===2&&!world.chapel&&quiet())fx('breath',{fix:true,x:.30,z:.1,g:.16,wet:.03});
        await waitNave(quietFor,()=>warned);
        if(time<replyUntil)await waitNave(replyUntil-time);
        if(warned&&!caught&&!done()){
          await waitNave(Math.max(.2,suspectUntil-time),()=>!warned||!!stone);
          if(!caught&&!stone&&time>=distraction&&alertGuard&&!done()){
            const q=guardCall(alertGuard,alertGuard.id===1?'nr_watch_reset':'lh3',{g:1.69,ref:8,wet:.22});
            chatVoice=q;await waitNave(q.dur+.14,()=>!!stone||q.stopping);
          }
        }
      }
      if(caught){
        busy=true;S.falls++;mode('none');alarm?.stop(.08);chatVoice?.stop(.08);
        for(const src of PB.srcs)if(/^bell[012]$/.test(src.n))src.stop(.08);
        const w=alertGuard||near();
        await say(w.id===1?'lc':'nr_watch_grab',{x:w.x,z:w.z,g:1.54,ref:8,wet:.23},{skip:false});
        fx('baton',{x:me.x,z:me.z-1,g:.91});fx('bump',{x:me.x,z:me.z-.5,g:1});me_('woosh',.31);await wait(.75);
        me.z=check;section=Math.max(0,sections.findLastIndex(v=>me.z<=v.z));
        me.x=sections[section].x;BELL=sections[section].bell;PB.setRoom(...sections[section].room);
        S.area=world.area=['Entrance gallery','Great nave','Side chapel','Stair gallery'][section];
        for(const g of W)Object.assign(g,{x:g.startX,z:g.baseZ,v:g.startV,step:g.phase,target:null,state:'patrol',react:0});
        distraction=0;stone=alarm=alertGuard=impactGuard=null;throws=Math.max(throws,1);
        await say('lcr');caught=warned=false;loud=0;idle=1;busy=false;mode('nave');
      }
      i++;
    }
  }finally{off();W.forEach(w=>w.own.stop());S.replayAction=null;world.repeating=false;}
  busy=true;ringing=false;world.phase='exit';S.replayAction=null;mode('none');for(const src of PB.srcs)if(/^bell[012]$/.test(src.n))src.stop(.16);await wait(.85);me_('good',.2);await say('nm_church_exit',null,{gap:.19});fx('doorc', { x: 0, z: me.z - 1, g: .8 }); await wait(.54);silence(.8);await wait(.52);PB.acoustics?.leave();
} });

// ------------------------------------------------------------------ 5. the crypt
/* Two taps make a walk: left foot, right foot. Tapped slowly it is a tiptoe, tapped fast it is a
   run, and tapped too fast it is a fall. Two taps on the same side step that way. */
registerMode('crypt-sluice',[['L','Pull left handle'],['R','Pull right handle'],['I','Leave the pump']],{ArrowLeft:'L',ArrowRight:'R',e:'I',space:'I'});
const cryptGalleryRects=[[-4.5,4.5,-12,5],[-11,-3,-1.8,2.2],[-14,-8,-3.5,4],[3,11,-4,0],[9,14,-6.5,3],[7,11,-11,-4.5],[2.5,10,-10.5,-7.5],[-18,-12,-1.8,2.2],[-20,-16,-4.8,3]];
const cryptShortcutRects=[[-19.7,-16.3,-12.5,-3.5],[-19,-3,-12,-9.1]];
const cryptGalleryZones=[
  {test:(x,z)=>x<-4.8&&z<-6.2,name:'Dry service conduit',room:[.39,.17,3000,.012],rate:.83,stepWet:.085},
  {test:(x,z)=>x<-15.8,name:'Sluice chamber',room:[.72,.32,2600,.016],rate:1.03,stepWet:.27},
  {test:(x,z)=>x<-7,name:'Old sleeping alcove',room:[.45,.22,1250,.013],rate:.88,stepWet:.36},
  {test:(x,z)=>x>7&&z<-5.8,name:'Abandoned drainage room',room:[1.48,.42,1850,.024],rate:.97,stepWet:.76},
  {test:(x,z)=>x>8,name:'Names gallery',room:[1.85,.49,1700,.032],rate:.91,stepWet:.84},
  {test:()=>true,name:'Water gallery',room:[.92,.37,1700,.019],stepWet:.45}
];
const makeCryptGallery=open=>acousticMap(open?[...cryptGalleryRects,...cryptShortcutRects]:cryptGalleryRects,cryptGalleryZones);
const cryptPull=(count,last,k)=>k==='L'||k==='R'?(k!==last?{count:count+1,last:k}:{count,last}):{count,last};
const cryptQuietLimit=(wrapped,drained,K,ease)=>((wrapped?.33:.42)-(drained?.07:0))/(K*ease);
SC.push({ name: 'The crypt', need: () => [...LISTENER,...DOORWAYS,'husk','chain','ep_waterpump','cistern_settle','cistern_alert',...V('uh1','uh2','uh3','nu_c_stop'),...V('u4b','u4c','u6','u7','u8b','u10','u15','ul','ur','uc','ux','uh1','uh2','uo1','uo2','us2','x3', 'pt', /^nu_c_/, /^n3u_c_/, /^h[lrbf]$/, 'dr_crypt_gate','da_near'), 'lw_crypt','lw_drip','lw_grit','lw_creak','lw_vault','ep_comms_static','ep_flood_amb','ep_waterpump','ep_valve_clunk','ep_platform_creak','ep_shutter','ns3_sluice_release','grind','husk','cistern_run','cistern_alert','cistern_settle','stone_names','bottle_roll','cistern_bolt0','cistern_bolt1','cistern_knock0','cistern_knock1','cistern_knock2','draft', 'drip0', 'drip1', 'slap0', 'slap1', 'slap2', 'trip', 'breath', 'heart', 'bump', 'bell1', 'captain_whistle', 'doorc', 'creak', 'clunk', 'chain', 'woosh', 'tapeon', 'tapehiss', 'mbox', 'mride', 'good','no','ok','cloth','glass','zin','zout', 'step0', 'step1', 'step2', 'step3', 'step4'], async go() {
  // A saturated, suffocating lower world. The first sound is real water
  // just below the feet; no generic suspense score over the loss of contact.
  PB.setRoom(.84,.38,1650,.018);put(0,0);await arrive('crypt-gallery',{rects:cryptGalleryRects});
  const cryptBed=play('lw_vault',{mode:'bed',loop:true,g:.03});   // the vault's own air. Any louder and the two are mistaken for each other
  const water=play('lw_crypt',{x:-1.6,z:-2.8,y:-1.15,loop:true,g:.34,ref:2.7,wet:.28});
  const world=S.world={part:'crypt-gallery',area:'Water gallery',phase:'arrival',near:null,discoveries:[],wrapped:false,bottle:false,bottleSpent:false,names:false,sluiceOpened:false,sluicePulls:0,sluiceLast:null,shortcutUsed:false,steps:0,leg:0,turn:0,huskOutcome:null};
  let wrapped=false,bottle=false,decoyPending=false;store.set('epic.crypt.names',false);store.set('epic.crypt.drainOpened',false);store.set('epic.crypt.shortcutUsed',false);
  const mum={fix:true,clear:9,x:-.14,z:.40,g:1.48,ref:2.4,wet:.035,mode:'poi'},K=soft();
  let nd=now()+.48,depth=0;const pools=[[-1.4,-2],[1.8,-6],[-1.2,-3],[2.5,-5]];
  tick((dt,t)=>{
    if(t<nd||world.phase==='search'||PB.focus>.17||['choice','escape-care','complete'].includes(world.phase))return;
    // A few close, almost tactile drips. Leave negative space around
    // breathing and wind; the running tunnel has its own rhythm.
    const drained=world.sluiceOpened&&!['chase','escape-care'].includes(world.phase);nd=t+(drained?rnd(4,9):rnd(2.1,5.9));if(world.phase==='chase'&&[...PB.srcs].some(s=>s.n==='draft'&&s.g>0&&!s.stopping))return;
    const q=pools[Math.min(3,depth)];fx(pick(['drip0','drip1','ns_pipe_drip']),{fix:true,x:q[0]+rnd(-.4,.4),z:q[1],y:rnd(-1.4,.7),g:rnd(.13,.25)*(drained?.48:1),wet:drained?.16:.37,rate:rnd(.93,1.12)});
  });
  // the player's feet
  let last = '', lastT = -9, down = 0, fast = 0, trips = 0, beat = 0;
  const W = { on: false, steps: 0, run: false, double: null, step: null };
  const freshFeet=()=>{last='';lastT=-9;fast=0;down=0;clearInput();};
  const surface=()=>{
    const dry=world.sluiceOpened&&world.leg!==2;
    return wrapped?(dry?'soft':'wrapped'):(dry?'grit':'wet');
  };
  const cue=text=>{
    const c=$('cap');if(S.caps&&!c.dataset.id&&c.textContent!==text)c.textContent=text;
  };
  tick((dt, t) => {
    beat-=dt;if(W.on&&beat<=0){
      beat=W.run?rnd(.48,.72):rnd(2.8,6.2);
      if(world.phase!=='escape-care'&&!world.wind)me_('heart',W.run?.142:.055);
    }
    const p = W.on && take('LR'); if (!p || t < down) return;
    const gap = p.t - lastT, same = p.k === last && gap < .9; lastT = p.t; const side = p.k === 'L' ? -1 : 1;
    if(same){last='';fast=0;W.double?.(side);return;}
    last = p.k; fast = gap < .14 ? fast + 1 : 0;
    if(W.run&&fast>2&&!world.wind){
      fast=0;trips++;down=t+.64;last='';
      me_('trip',.65);me_('breath',.25);
      if(trips%3===1&&PB.focus<.1)bark('u8b',{...mum,z:-.35,g:1.8});
      return;
    }
    const sliding=!!world.turn;
    footstep(side,{surface:surface(),turn:sliding,run:W.run||gap<.35,g:sliding?.7:W.run?.99:.91,wet:world.sluiceOpened?.22:.43});
    W.steps++;world.steps=W.steps;W.step&&W.step(gap);
  });
  // At first the radio is the only human sound. The crackling line cuts off;
  // Mother's close voice arrives from behind, then a real, quiet space opens.
  const radio=fx('ep_comms_static',{fix:true,x:.47,z:-.16,g:.22,ref:2,wet:.015});
  await wait(4.2);radio.stop(.12);await say('nu_c_radio',null,{gap:.025});
  const drop=fx('ep_comms_static',{fix:true,x:.47,z:-.16,g:.15,ref:2,wet:.015});
  await wait(.31);drop.stop(.035);cryptBed.fade(.012,.22);water.fade(.22,.22);
  await wait(.94);await say('nu_c_mother',mum,{gap:.06});
  // A small, close wet movement tells the listener what their feet are in.
  footstep(1,{surface:'wet',turn:true,g:.74,wet:.14});
  await wait(.39);await say('nu_c_warm',null,{gap:.14});
  // The upper gallery is a navigable loop, not a staging corridor: two side
  // rooms and a lower branch can be explored in any order, or ignored entirely.
  // Each discovery has a directional physical sound and a distinct purpose.
  const exit={x:0,z:-10.4},nodes=[
    {id:'crypt-shoes',title:'Quiet shoes',line:'nu_c_shoes',x:-11,z:.1,sound:'cloth',gain:.90,reward:'wrap'},
    {id:'crypt-names',title:'Names in the stone',line:'nu_c_names',x:12.1,z:-2.4,sound:'stone_names',gain:.87,reward:'names'},
    {id:'crypt-bottle',title:'The marked bottle',line:'nu_c_bottle',x:9.4,z:-8.3,sound:'glass',gain:.83,reward:'bottle'},
    {id:'crypt-sluice',title:'The service sluice',line:'n3u_c_drain',x:-18.5,z:-2.4,sound:'ep_valve_clunk',gain:.88,reward:'sluice'}
  ];
  let galleries=makeCryptGallery(false);
  PB.map=galleries;S.surveyLandmarks=[{id:'crypt-stairs',title:'Draught towards the stairs',...exit},...nodes.map((n,i)=>({id:n.id,title:['Cloth rustle','Stone scratching','Glass rattle','Metal ratchet'][i],x:n.x,z:n.z,found:!!n.found}))];put(0,3);water.fix=false;water.x=-2.1;water.z=-4.5;water.g=.27;cryptBed.fade(.037,.45);
  // A genuinely different-sounding drainage pocket; the side rooms have
  // something to hear even before Interact. The draught remains the exit.
  const flood=play('ep_flood_amb',{x:8.8,z:-9.6,y:-1.2,loop:true,g:.29,ref:2.7,wet:.37});
  const alcove=play('lw_vault',{x:-11.5,z:1.4,loop:true,g:.105,ref:3,wet:.15,rate:.86});
  const servicePump=play('ep_waterpump',{x:-18.3,z:-2.7,loop:true,g:.32,ref:3.5,wet:.17,rate:.78});
  let free=true;world.phase='search';const draught=play('draft',{...exit,loop:true,mode:'poi',g:.83,ref:4,wet:.23,guide:true});
  let walk=null,endRoute=null;
  const attachGallery=()=>{
    walk?.();endRoute?.();PB.map=galleries;
    walk=navigateMap(galleries,{free:()=>free,speed:3.2,stepGain:.48,onZone:z=>{
      if(!z)return;S.area=world.area=z.name;PB.setRoom(...z.room);
      if(z.name==='Dry service conduit'&&world.sluiceOpened&&!world.shortcutUsed){
        world.shortcutUsed=true;store.set('epic.crypt.shortcutUsed',true);
        fx('ep_platform_creak',{x:me.x,z:me.z,mode:'poi',g:.33,wet:.07,ref:2.5});
      }
      cryptBed.fade(z.name==='Dry service conduit'?.009:z.name==='Old sleeping alcove'?.012:z.name==='Names gallery'?.025:.042,.42);
    }});
    endRoute=routeCue(galleries,exit,draught,{name:'draft'});
  };
  attachGallery();
  let prev=null,nextObject=now();for(const [i,n] of nodes.entries())n.next=now()+.45+i*1.9;
  const discoveryTick=tick((dt,t)=>{
    if(!free||S.mode!=='walk')return;
    const near=nodes.find(n=>!n.found&&rel(n.x,n.z).d<2.2&&galleries.sight(me,n));
    world.near=near?.id||null;if(world.near!==prev&&world.near)me_('good',.13);prev=world.near;
    if(PB.focus>.18||t<nextObject)return;
    for(const n of nodes){
      if(t<n.next||n.found)continue;const d=rel(n.x,n.z).d;if(d>18)continue;const gain=n.gain;
      n.next=t+rnd(d<6?3.7:5.3,d<6?6.2:9.5);nextObject=t+rnd(.85,1.6);
      // One source, never two simultaneous copies of an object. If
      // occluded, it radiates more softly at the doorway.
      if(PB.acoustics?.active||galleries.sight(me,n))fx(n.sound,{x:n.x,z:n.z,g:gain,ref:3.2,wet:.27,mode:'poi',guide:true,rate:rnd(.93,1.07)});
      else if(d<15){const p=galleries.route(n);fx(n.sound,{...p,g:gain*.58,ref:3.6,wet:.43,mode:'poi',skipMap:true});}
      break;
    }
  });
  const journal=n=>{const j=store.get('discoveries',[]);if(!j.some(x=>x.id===n.id))store.set('discoveries',[...j,{id:n.id,title:n.title,line:n.line}]);};
  const galleryGuide=()=>{if(world.near){bark('da_near');return;}const p=galleries.route(exit),angle=rel(p.x,p.z).a;bark(Math.abs(angle)<.4?'hf':Math.abs(angle)>2.3?'hb':angle<0?'hl':'hr');};
  setConfirmGoal(exit,1.5,'dr_crypt_gate');S.aid='nu_c_route';S.replayAction=galleryGuide;
  // A completely optional hand-operated sluice. The player can leave it
  // halfway and return. Each alternating lever physically advances the
  // ratchet, reducing the pump load. No waiting, timer or hidden input.
  async function openSluice(n){
    free=false;world.near=null;world.phase='sluice';world.part=null;mode('none');draught.fade(.15,.14);
    for(const v of PB.srcs)if(v.n==='ep_valve_clunk'&&!v.loop&&!v.stopping)v.stop(.10);
    await say('n3u_c_sluice',null,{gap:.10});await say('n3u_c_pull',null,{skip:false,gap:.05});
    const wrench=play('grind',{fix:true,x:.26,z:-.66,loop:true,g:.10,wet:.095,ref:2.5,mode:'poi',priority:'critical',rate:.79});
    S.aid='n3u_c_pull';S.replayAction=()=>bark('n3u_c_pull');mode('crypt-sluice');
    let left=false;
    while(world.sluicePulls<6){
      const p=await until(()=>take('LRI'));
      if(p.k==='I'){left=true;break;}
      const before=world.sluicePulls,result=cryptPull(before,world.sluiceLast,p.k);
      world.sluicePulls=result.count;world.sluiceLast=result.last;
      if(before===result.count){fx('clunk',{fix:true,x:p.k==='L'?-.55:.55,z:-.51,g:.38,wet:.06});continue;}
      fx('ep_valve_clunk',{fix:true,x:p.k==='L'?-.64:.64,z:-.53,g:.76,wet:.07,mode:'poi',priority:'critical'});
      wrench.speed(.79+.065*world.sluicePulls,.12);wrench.g=.1+world.sluicePulls*.035;
      servicePump.g=Math.max(.1,.32-.033*world.sluicePulls);servicePump.speed(.78-.035*world.sluicePulls,.15);
      await wait(.22);
    }
    mode('none');wrench.stop(.22);
    if(!left&&world.sluicePulls>=6){
      world.sluiceOpened=true;store.set('epic.crypt.drainOpened',true);
      // The sound is at the actual new opening, not a screen-relative ding.
      servicePump.fade(.035,.55);water.fade(.095,.7);flood.fade(.10,.7);
      fx('ep_shutter',{x:-18.1,z:-4.9,g:.9,ref:4,wet:.22,mode:'poi'});
      await wait(.32);fx('ns3_sluice_release',{x:-18.2,z:-5.4,y:-1.0,g:.77,ref:4.8,wet:.24,mode:'poi'});
      await wait(.52);fx('ns_pipe_drip',{x:-18.3,z:-7.6,g:.54,ref:4,wet:.16,mode:'poi'});
      galleries=makeCryptGallery(true);await arrive('crypt-gallery',{rects:galleries.rects});attachGallery();
      await say('n3u_c_drain',null,{gap:.12});n.found=true;
      const foundLandmark=S.surveyLandmarks?.find(x=>x.id===n.id);if(foundLandmark)foundLandmark.found=true;
      world.discoveries.push(n.id);journal(n);me_('good',.19);
    }
    free=true;world.phase='search';world.part='crypt-gallery';S.aid='nu_c_route';S.replayAction=galleryGuide;draught.fade(.83,.28);mode('walk');
  }
  await say('nu_c_route',mum,{gap:.10});
  mode('walk');
  for(;;){
    const reason=await until(()=>{
      if(confirmArrival(exit,1.5,galleries,'dr_crypt_gate'))return 'exit';
      if(take('I')){if(world.near)return world.near;me_('no',.12);}
      return false;
    });
    if(reason==='exit')break;
    const n=nodes.find(n=>n.id===reason&&!n.found);if(!n)continue;
    if(n.reward==='sluice'){await openSluice(n);continue;}
    n.found=true;const foundLandmark=S.surveyLandmarks?.find(x=>x.id===n.id);if(foundLandmark)foundLandmark.found=true;world.discoveries.push(n.id);world.near=null;free=false;mode('none');draught.fade(.18,.14);
    fx(n.sound,{x:n.x,z:n.z,g:n.gain,ref:2.5,wet:.16,mode:'poi'});await wait(n.reward==='names'?.78:n.reward==='bottle'?.32:.16);
    await say(n.line,null,{gap:.06});journal(n);
    if(n.reward==='wrap'){wrapped=world.wrapped=true;me_('cloth',.33);}
    else if(n.reward==='bottle'){bottle=world.bottle=true;fx('glass',{fix:true,x:.28,z:-.45,g:.18,ref:2,wet:.08});}
    else if(n.reward==='names'){world.names=true;store.set('epic.crypt.names',true);await wait(.37);await say('nu_c_names_mum',mum,{gap:.12});}
    me_('good',.19);
    free=true;draught.fade(.83,.28);mode('walk');
  }
  endRoute();walk();discoveryTick();draught.stop(.16);flood.stop(.35);alcove.stop(.35);servicePump.stop(.30);S.surveyLandmarks=null;S.replayAction=null;S.goal=null;S.nav=null;PB.map=null;world.near=null;world.part=null;world.phase='lesson';
  mode('none');put(0,0);await arrive('crypt-steps');water.fix=true;water.x=-2.2;water.z=-4;water.g=world.sluiceOpened?.12:.29;PB.setRoom(.78,.33,1650,.016);
  await say('nu_c_step',mum,{skip:false,gap:.06});S.aid='nu_c_step';mode('feet');W.on=true;W.steps=world.steps=0;
  // The lesson waits for the player; no fixed-duration teleport.
  let reminder=now()+15;
  await until(()=>{if(W.steps>=5)return true;if(now()>reminder&&PB.focus<.1){reminder=now()+18;bark('nu_c_step',mum);}return false;});
  W.on=false;mode('none');
  // The stairwell opens into a vaulted cistern; water drips move overhead.
  depth=1;S.area=world.area='Cistern';world.phase='creep';water.x=-3;water.z=-3;water.g=world.sluiceOpened?.10:.25;PB.setRoom(2.0,.48,1750,.035);cryptBed.fade(.056,.5);
  fx('creak',{fix:true,x:.5,z:-2.2,g:.37,wet:.36});await wait(.61);

  // creeping past him
  const H={x:1.5,z:-7};
  let pos=0,want=0;await arrive('crypt-cistern',{moved:()=>pos});
  let stir=0,woke=false,took=false,calm=0,ease=1,diverted=false;
  const h=play('husk',{fix:true,...H,g:1.26,ref:3.2,wet:.16,loop:true,mode:'poi',sync:true});
  const box=store.get('tapes',[]).includes(3)?null:play('mbox',{fix:true,x:-1.6,z:-4.6,g:.5,loop:true,mode:'poi',wet:.1});
  const atHusk=(n,g)=>fx(n,{fix:true,x:h.x,z:h.z,g,ref:3.4,wet:.13,mode:'poi'});
  tick(dt=>{
    if(h.dead||world.phase!=='creep'||diverted||woke)return;
    pos+=clamp(want-pos,-dt*2.4,dt*2.4);h.z=H.z+pos;
    h.x+=clamp(H.x-h.x,-dt*.83,dt*.83);if(box)box.z=-4.6+pos;
  });
  // Let the husk breathe in the space before assigning action; the
  // recognition of another human matters more than another warning.
  await wait(.93);await say('nu_c_husk_pro',null,{gap:.16});
  await say('nu_c_husk_mum',mum,{skip:false,gap:.10});S.aid='nu_c_husk_mum';
  let next=now()+4.2;
  W.steps=world.steps=0;freshFeet();world.listening=false;
  W.step=gap=>{
    if(stir&&now()<calm){
      // The bottle rolls away only if a second footfall gives us away.
      // Do not charge the player for a step they never got to finish.
      W.steps--;world.steps=W.steps;
      if(bottle){bottle=world.bottle=false;world.bottleSpent=true;decoyPending=true;}
      else woke=true;
      return;
    }
    want+=.85;world.creepDistance=want;
    if(!stir&&gap<cryptQuietLimit(wrapped,world.sluiceOpened,K,ease)){
      stir=1;world.listening=true;h.g=.07;
      atHusk('cistern_alert',1.35);calm=now()+2.32*K;
    }
  };
  W.double=side=>{if(!stir&&side<0&&box&&!took&&Math.abs(box.z)<2.2)took=true;};
  mode('feet');W.on=true;let near=false,praised=false,heardThirst=false;
  while(want<11.5||stir||woke||decoyPending){
    await until(()=>woke||decoyPending||took===true||stir===1||now()>next||(box&&!near&&box.z>-2.2)||(!praised&&want>8.2)||want>=11.5);
    if(decoyPending){
      decoyPending=false;W.on=false;mode('none');stir=0;diverted=true;
      world.listening=false;h.g=.31;
      for(const s of PB.srcs)if(s.n==='v_uh2')s.stop(.068);
      const roll=fx('bottle_roll',{fix:true,x:-.3,y:-1.27,z:-.64,g:1.21,ref:4,wet:.17,mode:'poi'});
      const from=now(),x=h.x,z=h.z;
      await until(()=>{
        const k=clamp((now()-from)/1.12,0,1),p=k*(2-k);
        roll.x=-.3-4.3*p;roll.z=-.64-1.35*p;
        h.x=x-4.05*k*k;h.z=z+.31*k;
        return k>=1;
      });
      fx('slap1',{fix:true,x:h.x,y:-1.3,z:h.z,g:.986,ref:3.5,wet:.26,mode:'poi'});
      h.g=1.17;await wait(.32);await say('nu_c_decoy',null,{gap:.07});
      diverted=false;freshFeet();mode('feet');W.on=true;
    }else if(woke){
      S.falls++;W.on=false;mode('none');h.x=0;h.z=-.8;h.g=1.16;
      world.listening=false;me_('heart',.48);
      atHusk('slap0',.89);await say('uc',{fix:true,x:.3,z:-.4,g:1.42},{skip:false});
      me_('trip',.68);h.g=0;await wait(.84);
      want=pos=0;stir=0;woke=false;ease+=.22;
      W.steps=world.steps=world.creepDistance=0;
      Object.assign(h,{...H,g:1.29});await say('ux',mum);
      freshFeet();mode('feet');W.on=true;
    }else if(stir===1){
      stir=2;
      // Hold the breath and let the sudden intake be heard in full.
      // Mother explains the first near miss without a live failure clock.
      if(!W.warned){
        W.warned=true;W.on=false;mode('none');await wait(.40);
        await say('uh2',{fix:true,x:h.x,z:h.z,g:1.46},{skip:false,gap:.14});
        await say('nu_c_stop',mum,{skip:false,gap:.17});
        calm=now()+.48;
      }else cue('He holds his breath. Stand still.');
      await until(()=>woke||decoyPending||now()>=calm);
      if(!woke&&!decoyPending){
        stir=0;world.listening=false;
        const release=atHusk('cistern_settle',1.24);cue('He breathes out. Move slowly.');
        wait(release.dur-.16).then(()=>{if(world.phase==='creep'&&!stir&&!woke&&!diverted&&W.on)h.g=1.26;},()=>{});
        freshFeet();if(!W.on){mode('feet');W.on=true;}
      }
    }
    else if (took === true) { took = 'done'; W.on = false; mode('none'); box.stop(.1);h.g=.19;await tape(3);h.g=1.26;mode('feet');W.on=true;freshFeet(); }
    else if (box && !near && box.z > -2.2) { near = true; next = now() + 8; W.on=false;mode('none');await say('u4b',null,{gap:.04});await say('u4c',mum,{gap:.08});mode('feet');W.on=true;freshFeet(); }
    else if(!praised&&want>8.2){praised=true;if(PB.focus<.1&&now()-lastT>.34)bark('u6',mum);}
    else if(now()>next){
      next=now()+rnd(6.5,11);
      // At most one fragment from the husk between movement phases.
      // Breathing remains the dependable signal; don't make a voice metronome.
      if(!heardThirst&&PB.focus<.1&&now()-lastT>.42&&Math.abs(h.z)>1.5){heardThirst=true;bark('uh1',{fix:true,x:h.x,z:h.z,g:1.06,wet:.12});}
    }
  }
  W.on=false;mode('none');world.phase='reveal';box&&box.stop(.4);for(const v of PB.srcs)if(/^v_(u6|uh[123])$/.test(v.n))v.stop(.13);cryptBed.fade(.007,.30);water.fade(.08,.35);h.g=.78;await wait(.48);await say('nu_c_after_creep',null,{gap:.16});await wait(.45);
  const warning=play('captain_whistle',{fix:true,x:0,y:5,z:4,g:1.1,ref:4,wet:.79});await wait(.787);warning.stop(.085);h.g=.16;atHusk('cistern_alert',1.28);await wait(.24);await say('u7', { fix: true, x: .8, z: 2.2, g: 1.6 }, { skip: false });

  // the run: he is behind, and the way out is wherever the draught comes from
  const near_={...mum,clear:3,x:-.14,z:-.32,g:1.85},mus=play('mride',{mode:'music',loop:true,g:.035,sync:true});S.aid='nu_c_run';
  let gap=11,turn=0,leg=0,sway=0,slapT=0,tries=0,dr=null,hold=0,wrongUntil=0;
  let runHelp=false,runner=null,left=true;
  const LEG=[18,9,15,8,12],sides=[pick([-1,1])];
  sides.push(-sides[0],pick([-1,1]),-sides[0]);
  const rooms=['Cistern','Narrow passage','Flooded chamber','Ventilation passage','Exit passage'];
  const spaces=[[2,.42,1800,.03],[.55,.29,1500,.014],[1.8,.58,2400,.034],[.65,.23,4000,.014],[1.2,.34,2200,.022]];
  const score=[.065,.13,.09,.19,.245],lost=[0,0,0,0,0];
  await arrive('crypt-chase',{sides,lengths:LEG,leg:()=>leg,step:()=>W.steps});
  const atJunction=(side,retry=false)=>{
    W.steps=world.steps=0;world.wind=world.turn=turn=0;hold=0;world.leg=leg;
    depth=Math.min(3,leg+1);S.area=world.area=rooms[leg];
    PB.setRoom(...spaces[leg]);water.x=side*3;water.z=-2;
    water.g=leg===2?.43:.18;cryptBed.fade(leg===2?.063:.032,.3);
    if(!retry)fx('drip0',{fix:true,x:-side*2,z:-3,y:2,g:.36,wet:.5});
    mus.fade(score[leg],.28);
  };
  const resetRun=()=>{
    W.run=true;world.phase='chase';sway=0;slapT=.245;trips=0;beat=.58;wrongUntil=0;
    freshFeet();atJunction(leg?sides[leg-1]:-1,true);
    gap=world.gap=11+Math.min(2,tries);runner.x=0;runner.z=gap*.8;runner.g=.75;
    mode('feet');W.on=true;
  };
  W.step=()=>{
    if(turn){
      W.steps--;world.steps=W.steps;
      if(++hold>1){
        fx('bump',{fix:true,x:0,z:-.64,g:.51,wet:.13,mode:'poi'});
        down=now()+.17;hold=0;
      }
    }else if(gap<7)gap=Math.min(7,gap+.92);
  };
  W.double=side=>{
    if(!dr)return;
    // The first audible air opens the turn, even before the wall. A
    // listener who has already located the opening can take the inside line.
    if(side!==sides[leg]){
      fx('bump',{fix:true,x:side*.79,z:-.58,g:.6,wet:.2,mode:'poi'});
      down=now()+.2;wrongUntil=now()+.42;world.missedTurns=(world.missedTurns||0)+1;
      return;
    }
    footstep(side,{surface:surface(),turn:true,g:1.12,wet:.29});
    if(!turn)world.earlyTurns=(world.earlyTurns||0)+1;
    sway=-side*3;gap+=1.2;leg++;fast=0;wrongUntil=0;
    dr.stop(.21);dr=null;atJunction(side);cue('');
  };
  tick((dt,t)=>{
    if(!W.run||!W.on)return;
    if(t>=wrongUntil)gap-=dt*[2.05,2.42,1.82,2.64,2.90][leg]/K/(1+.12*tries);
    world.gap=gap;world.steps=W.steps;
    sway*=Math.exp(-dt*2.2);
    runner.x=sway+(left?.14:-.14);
    runner.z=Math.max(.35,gap*.8);
    slapT-=dt;
    if(slapT<=0){
      // Slight asymmetry within each stride, faster on the straight.
      left=!left;
      slapT=(left?.273:.316)*(leg===2?1.12:1)*rnd(.944,1.066);
      fx('slap'+pick([0,1,2]),{fix:true,x:runner.x+(left?-.23:.23),y:-1.27,z:runner.z,
        g:dr?.62:1.15,ref:3.3,wet:leg===2?.31:.175,mode:'poi'});
    }
    if(leg<LEG.length-1&&W.steps>LEG[leg]-6&&!dr){
      for(const s of PB.srcs)if(s.n==='v_u8b')s.stop(.08);
      world.wind=sides[leg];
      dr=play('draft',{fix:true,x:sides[leg]*2.4,z:-1.85,g:1.14,loop:true,mode:'poi',wet:.054,ref:3.8});
      mus.fade(.032,.14);
    }
    if(dr){
      const k=clamp(1-(LEG[leg]-W.steps)/6,0,1);
      dr.z=-1.85*(1-k)-.1;dr.x=sides[leg]*(2.4-k*.9);dr.g=1+1.03*k;
      if(W.steps>=LEG[leg])turn=world.turn=sides[leg];
      cue(world.wind<0?'Draught on your left.':'Draught on your right.');
    }
    runner.g=dr?.4:.75;
  });
  await say('nu_c_run',near_,{skip:false,gap:.025});
  h.g=0;runner=play('cistern_run',{fix:true,x:0,z:8.8,g:.75,ref:3.6,wet:.15,loop:true,mode:'poi'});
  resetRun();
  // Repeat suspends movement, including the pursuer and its footfalls.
  // At the corner, Mother's line answers the actual question in the room.
  S.replayAction=()=>{
    if(S.mode!=='feet'||world.phase!=='chase'||!W.on||runHelp)return;
    runHelp=world.repeating=true;W.on=false;clearInput();
    if(dr)dr.g=.23;
    mus.fade(.023,.11);runner.g=.24;
    const hint=bark(dr?(sides[leg]<0?'ul':'ur'):'nu_c_run',near_);
    wait(hint.dur+.10).then(()=>{
      runHelp=world.repeating=false;
      if(S.world!==world||world.phase!=='chase'||S.mode!=='feet')return;
      mus.fade(dr?.032:score[leg],.24);
      freshFeet();W.on=true;
    },()=>{runHelp=false;});
  };
  for(;;){
    const r=await until(()=>W.on&&((leg===LEG.length-1&&W.steps>=LEG[leg]&&'out')||(gap<.3&&'caught')));
    if(r==='out')break;
    S.falls++;W.on=false;mode('none');dr?.stop(.1);dr=null;cue('');
    world.phase='caught';world.wind=world.turn=0;runner.z=.3;runner.g=.6;mus.fade(.024,.2);
    me_('trip',.73);
    await say('uc',{fix:true,x:-.3,z:.35,g:1.6},{skip:false});
    runner.g=0;await wait(.56);
    // Retain solved turns and their acoustic space after a catch. Further
    // catches in the same stretch give a shorter, more targeted reminder.
    if(!tries)await say('ux',mum);
    else if(leg<4&&lost[leg])await say(sides[leg]<0?'ul':'ur',near_,{gap:.12});
    lost[leg]++;tries++;world.retries=tries;resetRun();
  }
  W.on=W.run=false;S.replayAction=null;world.phase='choice';mode('none');cue('');
  mus.stop(.35);water.fade(.07,.35);cryptBed.fade(.012,.4);runner.g=.42;
  await say('nu_c_door',null,{gap:.015});runner.stop(.21);fx('doorc',{fix:true,x:0,z:.8,g:1.36,wet:.18,mode:'poi'});await wait(.49);
  const door={fix:true,x:0,z:1.3,wet:.22};S.area=world.area='Behind the door';await arrive('crypt-door');
  // Three very different knocks, then breath. The pursuing monster turns
  // back into a voice. Give the plea and the player a genuine quiet gap.
  for(const [i,space] of [.295,.818,1.12].entries()){
    fx('cistern_knock'+i,{...door,g:[1.15,.86,.54][i],mode:'poi'});await wait(space);
  }
  // His own inhalation is part of the performance. A second breath
  // over his words would sound like someone else in the room.
  Object.assign(h,{g:0,x:0,z:1.6,occ:.41});
  await say('u10',{...door,g:1.28,wet:.10},{skip:false,gap:.24});
  h.g=.42;
  // This sound acquired a meaning in the optional names gallery. Only
  // recall it if this listener found the scratches on this visit.
  if(world.names){
    fx('stone_names',{...door,x:.42,g:.8,wet:.13,mode:'poi',occ:.23});
    world.namesRecalled=true;await wait(1.34);
  }else await wait(.82);
  await say('nu_c_tradeoff',mum,{skip:false,gap:.14});
  await say('nu_c_tradeoff_pro',null,{gap:world.names?.20:.06});
  S.aid='nu_c_choose';await say('nu_c_choose',mum,{skip:false,gap:.04});mode('choice',['Leave it unlocked','Lock him in']);me_('good',.14);
  const p=await chosen();mode('none');S.aid=null;caption('');S.freed=p.k==='L';store.set('freed',S.freed);
  if(S.freed){
    // The free route is not just a nicer line: leaving the latch open
    // creates a short, careful retreat. He is heard behind you, and the
    // player must make five slow steps to give him space. There is no
    // fail timer; rushing pauses progress. The sealed route is shorter.
    world.huskOutcome='release';fx('cistern_bolt0',{...door,g:.94,mode:'poi'});h.occ=0;PB.acoustics?.door('cell',1,.5);await wait(.35);
    await say('uo1',null,{gap:.05});await say('nu_c_free_move',null,{skip:false,gap:.05});
    world.phase='escape-care';world.steps=0;W.steps=0;W.double=null;W.run=false;freshFeet();h.g=.62;let hurried=false;
    W.step=gap=>{
      if(W.steps>1&&gap<.30){
        W.steps--;world.steps=W.steps;h.z=Math.max(1.2,h.z-.35);h.g=Math.min(.85,h.g+.09);
        if(!hurried&&PB.focus<.12){hurried=true;bark('nu_c_stop',mum);}return;
      }
      h.z=1.6+W.steps*1.12;h.g=Math.max(.31,.66-W.steps*.06);
      if(W.steps===2||W.steps===4){
        fx('slap0',{...door,y:-1.23,x:W.steps===2?-.23:.31,z:h.z,g:.68,mode:'poi',at:now()+.28});
      }
    };
    S.aid='nu_c_free_move';mode('feet');W.on=true;
    await until(()=>W.steps>=5);W.on=false;mode('none');world.huskOutcome='released';
    await wait(.53);h.g=0;await say('uo2',{fix:true,x:.2,z:6.8,g:2.1,ref:4,wet:.25},{gap:.14});
  }else{
    world.huskOutcome='sealed';fx('cistern_bolt1',{...door,g:1.1,mode:'poi'});h.occ=.7;
    await wait(.66);await say('nu_c_lock',null,{gap:.28});
    h.g=0;await say('us2',{...door,g:1.12,wet:.18},{gap:.12});
    fx('cistern_knock2',{...door,g:.45,rate:.94,mode:'poi'});await wait(1.23);
  }
  h.stop(.62);cryptBed.fade(.02,.3);water.fade(.06,.4);await wait(S.freed?.76:1.3);
  // The way on, with nobody to help you: another of them, walking up and down between you and the stairs.
  // If you left the door unlocked he is listening to what comes through it, not to you. If the sluice is open the floor is dry.
  W.on=false;
  await threeDoors({hint:'nr_three_doors',aid:'nr_three_doors'});
  await quietCrossing({
    rects:[[-3.5,3.5,-11,2],[-11,-2,-14,-9],[-11,-7,-25,-13],[-9,5,-30,-23],[1,5,-39,-29]],
    zones:[{name:'Bone store',test:(x,z)=>z<-12&&x<-6.5,surface:'grit',stepWet:.12,room:[.42,.2,1500,.012]},{name:'Long ossuary',test:(x,z)=>z<-22,surface:world.sluiceOpened?'grit':'wet',stepWet:.6,room:[2.5,.55,1700,.045]},
      {name:'Foot of the stairs',test:()=>true,surface:'stone',stepWet:.35,room:[1.1,.34,2300,.02]}],
    start:{x:0,z:.8},goal:{x:3,z:-37.4},sound:'chain',soundGain:1.9,every:1.7,   // the chain on the vault's gate, stirring in the draught down the stairs. The clock waits for the vault itself
    posts:[{x:-6,z:-25.5},{x:3,z:-25.5},{x:3,z:-29},{x:3,z:-25.5}],cover:{sound:'ep_waterpump',low:'ep_waterpump',x:-8,z:-27,on:[4.6,6],off:[3,4.4],g:1.7},
    inside:(x,z)=>z<-13&&z>-34,back:{x:-6,z:-11.4,h:0},hint:null,aid:'nu_c_stop',hearing:(S.freed?8:11)-(world.sluiceOpened?1.5:0),
    feet:['slap0','slap1','slap2'],tell:['cistern_settle'],turns:'cistern_alert',voice:{who:['uh2','uh3'],calm:'uh1'}});
  await say('u15',{g:1.5},{gap:.05});world.phase='complete';silence(.48);await wait(.52);PB.acoustics?.leave();
} });

// ------------------------------------------------------------------ 6. the tune lock
SC.push({ name: 'The tune lock', need: () => [...V('kb','nr_lock_memory',/^nu_k_/,/^n3u_k_/), 'nave','lw_church','ep_shutter','chime0','chime1','chime2','key_touch0','key_touch1','key_touch2',
  'key_jam','key_bar0','key_bar1','key_bar2','clunk','lesson_door', 'boot0', 'boot1', 'boot2', 'boot3', 'boot4'], async go() {
  put(0,0);await stand([1.65,.36,2400,.026],[-7,7,-3,13],{high:4.5});
  // After the pumps and pursuit, this lock is an almost silent human-sized
  // place. The notes themselves carry the recognition, not a suspense bed.
  const bed=play('nave',{mode:'bed',loop:true,g:.064});
  const air=play('lw_church',{loop:true,x:3,z:9,y:3,g:.055,ref:4,wet:.38});
  const world=S.world={area:'Tune lock',phase:'approach',round:0,mistakes:0,replays:0,notes:0,knownCall:false,latches:0};S.area=world.area;
  let listen=false,going=false,him=null,bt=now()+1.7,guardZ=12,guardX=-5,step=0;
  tick((dt,t)=>{
    if(listen||going||PB.focus>.16){him?.stop(.15);him=null;return;}   // one man at a time: nobody's boots under the two who hum
    if(t>bt){bt=t+[.9,2.6,.62,1.25,3.3,.71][step++%6]*rnd(.91,1.12);guardX=clamp(guardX+(step%2?.62:.19),-5,4);play(pick(BOOTS),{x:guardX,z:guardZ,g:.34,ref:3,wet:.46,rate:.92});
      // his keys go with his feet, and he hums, so that nobody takes his steps for their own
      if(him&&!him.dead)Object.assign(him,{x:guardX});
      if(step%2===0)play(pick(['warden_keys0','warden_keys1','warden_keys2']),{x:guardX,z:guardZ,y:-.4,g:.42,ref:3,wet:.4});else him=play(pick(MANNERS.hum_a.say),{x:guardX,z:guardZ,g:1.1,ref:4.5,wet:.4,mode:'poi'});}
  });
  // Two wardens work this corridor and never stop humming, one low, one quick. They hum as they come and break off to speak,
  // and never over the notes of the lock.
  // He walks the whole way at one pace, and his tune walks with him.
  const passing=async(who,from,to,n)=>{
    const names=MANNERS[who].say,all=n*(who==='hum_a'?1.5:2.1),began=now();let foot=0,tune=null,next=began;going=true;
    const at=()=>{const u=clamp((now()-began)/all,0,1);return {u,x:from.x+(to.x-from.x)*u,z:from.z+(to.z-from.z)*u};};
    const along=tick((dt,t)=>{const p=at();if(tune&&!tune.dead)Object.assign(tune,{x:p.x,z:p.z});if(p.u<1&&t>=next){next=t+.62;fx(BOOTS[foot++%5],{x:p.x,z:p.z,g:.4,ref:3,wet:.45,mode:'poi'});}});
    try{
      for(let i=0;i<n;i++){const p=at();tune=fx(names[(i*2+n)%names.length],{x:p.x,z:p.z,g:1.9,ref:4.5,wet:.4,mode:'poi'});await wait(Math.max(.75,(tune?.dur||.9)+.16));}
    }finally{along();going=false;bt=now()+1.6;}
  };
  // A recognisable voice returns, abruptly and only briefly. The enemy's
  // physical approach occupies the gaps rather than sitting under the notes.
  await wait(.32);fx('clunk',{fix:true,x:0,z:-.65,g:.20,wet:.09});await wait(.21);
  await say('nu_k_entry',null,{gap:.10});await wait(.26);listen=true;await passing('hum_a',{x:-6,z:11},{x:-3.4,z:8.4},4);
  listen=true;await say('nu_k_radio',null,{skip:false,gap:.07});S.aid='nu_k_radio';
  const AT = [{ x: -1.3, z: -.25 }, { x: 0, z: -1.4 }, { x: 1.3, z: -.25 }], KEY = ['L', 'M', 'R'];
  let activeRing=null;
  const touch=i=>{
    fx('key_touch'+i,{fix:true,...AT[i],z:AT[i].z*.81,g:.64,ref:3,mode:'poi',wet:.09,invariant:true});
    activeRing?.stop(.054);
    activeRing=play('chime'+i,{fix:true,...AT[i],g:.6,ref:3,mode:'poi',wet:.104,invariant:true});
  };
  const display=(phase,n,total)=>{
    if(!S.caps)return;
    const text=phase==='listen'?'Listen':phase==='step'?'Match this key':'Your turn';
    $('cap').textContent=text+'  ·  '+n+' of '+total;
  };
  // Replaying or missing never changes the pattern. On request the time
  // between attacks widens. Leave an audible trough before every strike,
  // particularly when two consecutive positions have the same pitch.
  async function hear(seq,round,slow=false){
    const span=slow?.79:[.74,.62,.52][round];
    const gap=slow?.216:.151;
    world.phase='listen';world.notes=0;
    await wait(slow?.31:[.36,.70,.95][round]);
    for(const i of seq){
      touch(i);world.notes++;display('listen',world.notes,seq.length);
      await wait(span-gap);activeRing.stop(.084);await wait(gap);
    }
  }
  // At the third miss the mechanism remains engaged at the next key.
  // It never fills in an answer. The player can hear the whole call
  // again on Repeat or complete it one key at a time, without a timer.
  async function answer(seq){
    let replay=false;
    S.replayTune=()=>{replay=true;clearInput();};
    world.phase='repeat';world.notes=0;
    try{
      mode('bells');display('repeat',0,seq.length);
      for(const i of seq){
        if(world.guided){
          // Leave the response queue intact. A quick second tap between
          // the answer and its next prompt still belongs to this call.
          world.phase='step';display('step',world.notes+1,seq.length);
          touch(i);await wait(.436);activeRing.stop(.074);await wait(.159);
          world.phase='repeat';
        }
        const p=await until(()=>replay?{again:true}:take('LMR'));
        if(p.again)return 'replay';
        const j=KEY.indexOf(p.k);
        touch(j);
        if(j!==i){
          // Even a rejected press has to sound before the bar jams.
          mode('none');await wait(.267);activeRing.stop(.092);await wait(.129);
          fx('key_jam',{fix:true,...AT[j],g:.77,wet:.095,mode:'poi'});
          return 'miss';
        }
        world.notes++;world.phase='accepted';display('repeat',world.notes,seq.length);
        // A tight burst of valid taps queues instead of silencing each
        // new key before its onset. A long hesitation is always fine.
        await wait(.167);
        if(world.guided&&world.notes<seq.length){activeRing.stop(.07);await wait(.184);}
        if(!world.guided)world.phase='repeat';
      }
      return 'done';
    }finally{S.replayTune=null;mode('none');caption('');}
  }
  // Preserve the learned dispatch call and the supplied closing pattern.
  const a=Math.floor(rnd(0,3)),b=(a+pick([1,2]))%3,learned=!!store.get('epic.listening.dispatch',false);
  world.knownCall=learned;
  // The last bar is the tune from the schoolroom. It gives the first two notes and waits.
  const taught=!!store.get('epic.chapelLessonClue',false);
  const rounds=[learned?[2,0,1]:[a,b,3-a-b],learned?[2,1,0]:[b,b,a,3-a-b],[0,1,2,1,0]];
  for(let r=0;r<rounds.length;r++){
    const seq=rounds[r],memory=taught&&r===2;world.round=r+1;world.misses=0;world.guided=false;world.memory=memory?seq:null;
    if(memory)await say('nr_lock_memory');
    listen=true;bed.fade(.008,.16);air.fade(.01,.16);
    let slow=false;
    for(;;){
      await hear(memory&&world.misses<2&&!world.replays?seq.slice(0,2):seq,r,slow);
      const outcome=await answer(seq);
      if(outcome==='done')break;
      activeRing?.stop(.09);world.phase='retry';slow=true;
      if(outcome==='replay'){world.replays++;await wait(.179);continue;}
      world.mistakes++;world.misses++;
      await wait(.318);
      if(world.misses===1)await say('kb',null,{gap:.13});
      else if(world.misses===2)await say('nu_k_keys',null,{gap:.19});
      else world.guided=true;
    }
    world.phase='released';await wait([.117,.254,.54][r]);activeRing?.stop(.11);await wait(.141);
    world.latches=r+1;
    fx('key_bar'+r,{fix:true,x:[-.92,.82,0][r],z:[-1.1,-1.4,-.65][r],g:[.71,.76,.85][r],
      wet:[.20,.24,.09][r],mode:'poi',priority:'critical'});await wait([.795,.86,.788][r]);
    if(r===0){
      // The second warden corrects the first. People in the Chapel
      // weren't allowed to use a learner's name.
      listen=true;guardZ=6.5;guardX=-2.5;if(learned){await say('n3u_k_dispatch',null,{gap:.12});await wait(.26);}
      await passing('hum_a',{x:-6,z:8.5},{x:-3.2,z:5.1},4);
      await say('nu_k_warden_a',{x:-3.2,z:5.1,g:1.48,ref:6,wet:.29},{gap:.09});
      await wait(.18);
      await say('nu_k_warden_b',{x:2.1,z:5.9,g:1.65,ref:6,wet:.27},{gap:.10});
      await passing('hum_b',{x:2.6,z:6.6},{x:6,z:10.5},3);await wait(.5);
    }else if(r===1){
      // A metal gate closes far behind. A brief hush, then the familiar
      // pattern begins. This is pressure, not an arbitrary timer.
      listen=true;guardZ=3.9;guardX=1.7;const barrier=fx('ep_shutter',{x:1,z:7,g:.29,ref:4,wet:.42});await wait(.74);barrier.stop(.18);await passing('hum_b',{x:4.6,z:8},{x:-3.4,z:5.2},4);await wait(.7);
    }

  }
  listen=true;world.phase='recognition';
  // The player has just physically replayed a memory. Do not explain it
  // twice. Leave the ringing tail and a moment to notice it themselves.
  await wait(.84);await say('nu_k_recognize',null,{gap:.28});await wait(.66);
  fx('lesson_door',{fix:true,x:.39,z:-1,g:.82,mode:'poi',wet:.182});bed.fade(.065,.3);air.fade(.075,.3);
  world.phase='complete';await wait(1.58);silence(.34);await wait(.294);
} });

// ------------------------------------------------------------------ 7. the vault
registerMode('vault-ring',[['L','Turn left'],['R','Turn right'],['A','Fit stop'],['I','Leave the bench']],{ArrowLeft:'L',ArrowRight:'R',space:'A',e:'I'});
const vaultStopDelta=(target,angle)=>{const d=(target-angle)%360;return d>180?d-360:d< -180?d+360:d;};
const vaultPinRange=(indexed,done)=>indexed&&done===0?[18,30]:[60,140];
// A bench and a safe share a mechanism. Each notch passes the same spring.
// The bright double tick is truthful across the entire acceptable window,
// including the extra play gained by bringing the brass shim.
const safeParts=['safe_clock','safe_handle','safe_grip','safe_shim','safe_release','safe_ring',
  ...Array.from({length:6},(_,i)=>'safe_tooth'+i),'safe_pin0','safe_pin1','safe_pin2'];
function safeWheel(world,{modeName,side,drift,tolerance,aid,bench=false,shim=false}){
  const remaining=side;let notch=0,position=0,next=0,settled=0;
  let attempts=0,read=0,voice=null,latest=null;
  const centre=()=>Math.abs(vaultStopDelta(remaining,position))<=tolerance;
  const visible=()=>{
    const d=vaultStopDelta(remaining,position);
    if(bench){world.stopRingOffset=d;world.stopRingCentered=centre();}
    else {world.centered=centre();world.tolerance=tolerance;}
    return d;
  };
  function guide(){
    if(S.mode!==modeName||voice&&!voice.dead&&!voice.stopping)return;
    clearInput();latest?.stop(.046);next=0;
    voice=bark(aid);
    world.dialHelp=true;
  }
  const watch=tick((dt,t)=>{
    if(S.mode!==modeName)return;
    if(voice){
      if(!voice.dead&&!voice.stopping)return;
      voice=null;clearInput();world.dialHelp=false;
      next=0;
    }
    const before=vaultStopDelta(remaining,position);
    const turn=(held.R?1:0)-(held.L?1:0);
    const abs=Math.abs(before),settling=abs<27;
    const slow=attempts>1?.68:1;
    const speed=(settling?(shim?22:31):drift)*slow;
    const alignedBefore=centre();
    if(turn!==settled)settled=0;
    if(turn&&!settled){
      const advance=turn*dt*speed;
      const toward=turn*before>0;
      const reach=toward&&Math.abs(advance)>=abs;
      if(reach){
        // A touch latch cancels at the true centre. A physical key can
        // continue past it. The shim catches the wheel until released.
        releaseLatch(turn===1?'R':'L');
        if(shim||attempts>=3||!held[turn===1?'R':'L']){
          settled=turn;
        }
      }
      position+=settled?before:advance;
    }
    const d=visible(),centred=centre();
    const tooth=Math.round(position/9);
    if(tooth!==notch&&Math.abs(d)>tolerance+1){
      fx('safe_tooth'+(Math.abs(tooth)%6),{fix:true,x:.071*turn,z:-.41,y:-.52,g:.49,mode:'poi',wet:.024});
    }
    notch=tooth;
    // Centre can be crossed between ticks at speed. Signal it on this
    // frame, and never leave the fast pulse running after overshooting.
    if(centred!==alignedBefore){latest?.stop(.022);next=0;}
    if(t<next)return;
    const a=clamp(d,-90,90)*Math.PI/180,near=1-Math.min(1,Math.abs(d)/90);
    const beat=centred?(.118+(read++%2)*.268):.44-near*.24;
    next=t+beat;
    if(!centred)read=0;
    latest=fx('tick',{fix:true,x:centred?0:Math.sin(a)*1.4,z:centred?-1.4:-Math.cos(a)*1.4,
      g:.74+near*.58,mode:'poi',priority:'critical',invariant:true,rate:centred?1.5:.84+near*.29,wet:.038});
  });
  const end=()=>{watch();latest?.stop(.046);voice?.stop(.055);world.dialHelp=false;world.centered=false;};
  function reset(){
    attempts++;settled=read=0;next=0;latest?.stop(.05);clearInput();
  }
  visible();
  S.replayAction=guide;
  return {centre,reset,end,ready:()=>!voice};
}
SC.push({ name: 'The vault', need: () => [...LISTENER,...V('cv_1','cv_2','cv_3'),'vault_drier','ns6_hatch_locator',...V('s2','s3','s6','sm','t1','t2','t3',/^h[lrbf]$/,'navvault',/^nu_v_(?!whistle$)/,
  /^n3u_v_/, 'dr_vault_gate','da_near'), 'lw_vault','lw_creak','lw_grit','ep_archive_paper','ns3_wheel_ratchet',
  'vault','tick','clunk','no','good','captain_whistle','tapeon','tapehiss','zin','zout','bump',...safeParts,...BOOTS],async go(){
  PB.setRoom(3.9,.57,2200,.061);put(0,0);
  const world=S.world={part:'vault-explore',area:'Entrance passage',phase:'search',near:null,discoveries:[],wedge:false,stopRing:false,stopRingCentered:false,stopRingFitAttempts:0,pins:0};store.set('epic.vault.stopRing',false);S.goalCall={name:'tick',rate:1,loop:false};
  // Long, sparse, cold fields with a distinct left/right material.
  // They disappear as the player's attention narrows to the cool metal dial.
  const vaultBed=play('vault',{mode:'bed',loop:true,g:.19});
  const archivalAir=play('lw_vault',{x:-7,z:-12,y:2.1,loop:true,g:.28,ref:5,wet:.66});
  const machineAir=play('vault_drier',{x:12,z:-7,y:-.8,loop:true,g:.11,ref:4,wet:.36});   // the machine that keeps the papers dry. The crypt has the water pump, so the vault never does
  const vaultMap=acousticMap([[-5,5,-5,4],[3,10,-3,1],[7,13,-12,1],[1,10,-15,-10],[-5,4,-19,-10],[-2,2,-23,-16],[-11,-3,-3,1],[-12,-8,-14,1],[-11,-3,-17,-12],[-16,-10,-11,-6],[11,17,-9,-4],[13,17,-13.5,-8]],[
    {test:(x,z)=>x>13&&z<-9.1,name:'Service calibration bay',room:[.34,.12,3900,.009],stepWet:.12,rate:.97},
    {test:(x,z)=>x<-11.8,name:'Records alcove',room:[.58,.24,1800,.016],stepWet:.28,rate:.89},
    {test:(x,z)=>x>12.7,name:'Maintenance room',room:[.69,.29,3700,.018],stepWet:.48,rate:1.08},
    {test:(x,z)=>z<-16,name:'Safe chamber',room:[.84,.23,1950,.016],stepWet:.35,rate:.89},
    {test:(x,z)=>z<-8,name:'Stone archive',room:[.65,.3,2250,.03],stepWet:.85,rate:.95},
    {test:()=>true,name:'Entrance passage',room:[1.2,.55,5600,.022],stepWet:.38,rate:1.05}
  ]);
  await prep(vaultMap);into(vaultMap);const goal={x:0,z:-21},secrets=[
    {id:'vault-register',title:'The numbered register',line:'nu_v_register',x:-8.5,z:-15,sound:'ep_archive_paper',gain:.84},
    {id:'vault-testament',title:'An anonymous recording',line:'nu_v_record',x:-14,z:-8.8,sound:'tapeon',gain:.85},
    {id:'vault-wedge',title:'The brass wedge',line:'nu_v_wedge',x:15,z:-6.5,sound:'safe_shim',gain:.69,reward:'wedge'},
    {id:'vault-stop-ring',title:'The service stop ring',line:'n3u_v_ring_fit',x:15.4,z:-11.8,sound:'safe_ring',gain:.76,reward:'ring'}
  ];
  S.surveyLandmarks=[{id:'vault-safe',title:'Rhythmic ticking',...goal},...secrets.map((n,i)=>({id:n.id,title:['Paper rustle','Recorder click','Metal mechanism','Bench mechanism'][i],x:n.x,z:n.z,found:!!n.found}))];
  // Keep the original route to the safe, but both flanking corridors can
  // be taken freely and the new outlying rooms open onto them. The main
  // ticking and optional sound sources each have their own physical origin.
  let free=true,pulseAt=0,prev=null,wedge=false,nextObject=0;
  const closeHint=proximityHint();
  const mover=navigateMap(vaultMap,{free:()=>free,speed:3.5,onZone:z=>{if(!z)return;S.area=world.area=z.name;PB.setRoom(...z.room);vaultBed.fade(z.name==='Stone archive'?.27:z.name==='Records alcove'?.055:z.name==='Maintenance room'?.13:z.name==='Service calibration bay'?.035:z.name==='Safe chamber'?.055:.19,.42);}});
  for(const [i,n] of secrets.entries())n.next=now()+.45+i*1.55;
  setConfirmGoal(goal,1.8,'dr_vault_gate');S.aid='navvault';
  const vaultGuide=()=>{
    if(S.mode!=='walk')return;
    if(world.near){bark('da_near');return;}
    const portal=vaultMap.route(goal),a=rel(portal.x,portal.z).a;
    bark(Math.abs(a)<.4?'hf':Math.abs(a)>2.3?'hb':a<0?'hl':'hr');
  };
  S.replayAction=vaultGuide;
  async function calibrateRing(n){
    free=false;world.near=null;world.phase='ring-workshop';world.part=null;mode('none');
    for(const v of PB.srcs)if(v.n==='safe_ring'&&!v.loop&&!v.stopping)v.stop(.12);
    machineAir.fade(.025,.22);vaultBed.fade(.015,.20);archivalAir.fade(.035,.25);
    fx('safe_grip',{fix:true,x:.24,z:-.53,g:.81,wet:.035,mode:'poi'});await wait(.65);
    await say('n3u_v_ring',null,{gap:.07});
    await say('n3u_v_ring_aid',null,{gap:.06});
    const wheel=safeWheel(world,{modeName:'vault-ring',side:pick([-1,1])*rnd(30,48),drift:58,
      tolerance:10,aid:'n3u_v_ring_aid',bench:true});
    S.aid='n3u_v_ring_aid';mode('vault-ring');
    let fitted=false;
    try{
      for(;;){
        const p=await until(()=>take('I')||wheel.ready()&&take('A'));
        if(p.k==='I')break;
        world.stopRingFitAttempts++;
        if(wheel.centre()){fitted=true;break;}
        wheel.reset();me_('no',.28);await wait(.16);
      }
    }finally{wheel.end();S.replayAction=vaultGuide;mode('none');}
    if(fitted){
      world.stopRing=true;store.set('epic.vault.stopRing',true);
      fx('ns3_wheel_ratchet',{fix:true,x:.2,z:-.55,g:.83,wet:.04,mode:'poi'});await wait(.36);await say('n3u_v_ring_fit',null,{gap:.12});
      n.found=true;const foundLandmark=S.surveyLandmarks?.find(x=>x.id===n.id);if(foundLandmark)foundLandmark.found=true;
      world.discoveries.push(n.id);const j=store.get('discoveries',[]);if(!j.some(x=>x.id===n.id))store.set('discoveries',[...j,{id:n.id,title:n.title,line:n.line}]);
      me_('good',.18);
    }
    world.stopRingCentered=false;world.stopRingOffset=null;world.part='vault-explore';world.phase='search';free=true;
    machineAir.fade(.13,.4);archivalAir.fade(.28,.4);vaultBed.fade(.035,.3);S.aid='navvault';mode('walk');
  }
  // A shelf creaks in the archive before anyone speaks.
  fx('lw_creak',{x:-5,z:-11,y:1.8,g:.49,ref:6,wet:1.1});await wait(.69);
  await say('nu_v_enter',null,{gap:.16});
  // Open the doors before Finn says 'follow the ticking'. The instruction
  // and its point of reference should be audible at the same time.
  mode('walk');pulseAt=now()+.18;
  await say('nu_v_route');
  const cues=tick((dt,t)=>{
    if(!free||S.mode!=='walk')return;
    const portal=vaultMap.route(goal);S.nav={...portal,final:goal};const p=rel(goal.x,goal.z);
    const near=secrets.find(n=>!n.found&&rel(n.x,n.z).d<2.2&&vaultMap.sight(me,n));world.near=near?.id||null;
    if(world.near!==prev&&world.near){
      const n=secrets.find(item=>item.id===world.near);
      if(![...PB.srcs].some(s=>s.n===n.sound&&!s.stopping))n.next=t;
      nextObject=t;
    }
    prev=world.near;
    if(closeHint(world.near))bark('da_near');
    if(t>=pulseAt&&!surveyActive){
      pulseAt=t+(p.d<4?.52:.85);const through=vaultMap.sight(me,goal);
      play('safe_clock',{...(around()?{...goal,guide:true,guided:1}:portal),g:(through?(p.d<5?1.24:1.09):1.03)*(1-.29*PB.give),ref:5,wet:through?.16:.46,mode:'poi',skipMap:true,rate:1});
    }
    if(PB.focus>.18||t<nextObject)return;
    for(const n of secrets){
      if(t<n.next||n.found)continue;const d=rel(n.x,n.z).d;if(d>18)continue;const gain=n.gain;
      n.next=t+rnd(d<6?3.8:5.4,d<6?6.2:9.4);nextObject=t+rnd(.88,1.65);
      if(around()||vaultMap.sight(me,n))fx(n.sound,{guide:true,x:n.x,z:n.z,g:gain,ref:3.5,wet:.32,mode:'poi'});
      else if(d<15){const at=vaultMap.route(n);fx(n.sound,{...at,g:gain*.58,ref:4,wet:.54,mode:'poi',skipMap:true});}
      break;
    }
  });
  for(;;){
    const reason=await until(()=>{
      if(confirmArrival(goal,1.8,vaultMap,'dr_vault_gate'))return 'safe';
      if(take('I')){if(world.near)return world.near;me_('no',.12);}
      return false;
    });if(reason==='safe')break;
    const n=secrets.find(n=>n.id===reason&&!n.found);if(!n)continue;
    for(const v of activeSpeech())if(v.voiceLane==='hint')v.stop(.066);
    if(n.reward==='ring'){await calibrateRing(n);continue;}
    free=false;n.found=true;const foundLandmark=S.surveyLandmarks?.find(x=>x.id===n.id);if(foundLandmark)foundLandmark.found=true;world.near=null;world.discoveries.push(n.id);mode('none');
    for(const s of PB.srcs)if(s.n===n.sound&&!s.stopping)s.stop(.066);
    fx(n.sound,{x:n.x,z:n.z,g:n.gain,ref:3,wet:.30,mode:'poi'});
    await wait(n.id==='vault-testament'?.44:n.reward==='wedge'?.87:.43);
    const hiss=n.id==='vault-testament'?play('tapehiss',{fix:true,x:0,z:-.7,g:.25,loop:true}):null;
    await say(n.line,n.id==='vault-testament'?{fix:true,x:0,z:-.7,g:1.15,wet:.03}:null,{gap:.08});hiss?.stop(.18);
    if(n.id==='vault-testament'){await wait(.40);await say('nu_v_record_reply',null,{gap:.12});}
    const j=store.get('discoveries',[]);if(!j.some(x=>x.id===n.id))store.set('discoveries',[...j,{id:n.id,title:n.title,line:n.line}]);
    if(n.id==='vault-register'){
      store.set('epic.vault.register',true);
      if(store.get('epic.crypt.names',false)){
        fx('lw_grit',{fix:true,x:-.24,z:-.47,g:.24,wet:.08});await wait(.48);
        await say('n3u_v_names_echo',null,{gap:.13});
      }
    }
    if(n.id==='vault-testament')store.set('epic.vault.testament',true);
    if(n.reward==='wedge'){wedge=world.wedge=true;me_('clunk',.31);}
    me_('good',.22);free=true;mode('walk');
  }
  cues();mover();S.surveyLandmarks=null;S.nav=S.goal=S.replayAction=null;PB.map=null;mode('none');world.near=null;world.part=null;world.phase='unlock';
  for(const v of activeSpeech())if(v.voiceLane==='hint')v.stop(.066);
  for(const s of PB.srcs)if(s.n==='safe_clock'&&!s.stopping)s.stop(.052);
  archivalAir.stop(.42);machineAir.stop(.42);vaultBed.fade(.035,.43);
  // His hand finds the handle and tries it: a heavy metal door, locked. Then the dial.
  await wait(.35);fx('safe_handle',{fix:true,x:.12,y:-.35,z:-.55,g:1.05,wet:.22,mode:'poi'});await wait(1.35);
  // Broad room recedes into touch: close cylinder rattle, dry hands on
  // metal, no hint from behind until the first pin releases.
  // The dial is in a little steel room. The way in is behind you, to the right, and the archive is beyond the far wall.
  put(0,0);await stand([.64,.19,1800,.013],[-3.5,5,-4,6.2],{high:2.8,surface:'metal',rects:[[.5,2.5,6.2,7.2],[.5,6.5,7.2,19.5],[2,4,-5,-4],[-3,6,-26,-5]],
    zones:[{name:'The way in',test:(x,z)=>z>6.2,surface:'stone',room:[1.2,.55,5600,.022]},{name:'Stone archive',test:(x,z)=>z<-4,surface:'metal',room:[.65,.3,2250,.03]}]});
  fx('safe_grip',{fix:true,x:.14,z:-.68,y:-.25,g:.94,mode:'poi',wet:.06});await wait(.74);
  await say('nu_v_safe',null,{gap:.08});
  if(world.stopRing){
    fx('ns3_wheel_ratchet',{fix:true,x:.26,z:-.59,g:.64,wet:.035,mode:'poi'});
    await wait(.48);await say('n3u_v_ring_use',null,{gap:.08});
  }
  await say('nu_v_pins',null,{gap:.06});
  let done=0,turn=pick([-1,1]),stride=0,passage=null;
  world.misses=0;
  const approach={x:4.7,z:18,at:0};
  function closer(dt,t){
    // A single path behind the listener. A hint freezes the footsteps.
    // The approaching person never supplies the answer to a pin.
    if(world.dialHelp)return;
    approach.z=Math.max(3.4,approach.z-.81*dt);
    approach.x=Math.max(.49,approach.x-.236*dt);
    if(approach.z<=3.4||S.mode!=='dial'||world.centered||t<approach.at)return;
    approach.at=t+rnd(.593,.731);
    const lead=stride++%2?-1:1;
    play(pick(BOOTS),{x:approach.x+lead*.156,z:approach.z,y:-1.37,g:.46,ref:5,wet:.31,mode:'poi'});
  }
  async function whistle(hear,gain){
    const sound=play('captain_whistle',{x:approach.x,z:approach.z,ref:6,g:gain,wet:.39,mode:'poi'});
    const move=tick(()=>{sound.x=approach.x;sound.z=approach.z;});
    try{await wait(hear);}finally{move();sound.stop(.098);}
  }
  for(;done<3;){
    const span=rnd(...vaultPinRange(world.stopRing,done));
    if(done===0)world.firstPinSpan=span;
    const wheel=safeWheel(world,{modeName:'dial',side:turn*span,drift:79,
      tolerance:wedge?14:10,aid:'nu_v_instruction',shim:wedge});
    S.aid='nu_v_instruction';mode('dial');
    try{
      for(;;){
        await until(()=>wheel.ready()&&take('A'));
        if(wheel.centre())break;
        world.misses++;wheel.reset();mode('none');
        me_('no',.24);await wait(.15);
        if(world.misses===1)await say('sm',null,{gap:.055});
        mode('dial');
      }
    }finally{wheel.end();S.replayAction=null;mode('none');}
    fx('safe_pin'+done,{fix:true,x:turn*.085,z:-.58,y:-.37,g:1.04,mode:'poi',wet:.045});
    done++;world.pins=done;turn=-turn;
    if(done===1){
      await wait(.27);await say('s2',null,{gap:.07});
      passage=tick(closer);
      // A first short call, far behind. On the next pin the three notes
      // of the lock are audible before the character recognises them.
      await whistle(1.278,1.47);
      await say('nu_v_approach',null,{gap:.055});
    }else if(done===2){
      await wait(.26);await say('s3',null,{gap:.07});
      await whistle(2.209,1.35);
      await say('nu_v_recognised',null,{gap:.16});
    }
  }
  passage?.();S.aid=null;world.phase='revelation';
  await wait(.232);
  fx('safe_release',{fix:true,x:.19,z:-1,g:1.09,mode:'poi',wet:.22});
  await wait(2.982);await say('s6',null,{gap:.10});
  vaultBed.fade(.015,.3);me_('tapeon',.5);await wait(.53);const hiss=play('tapehiss',{fix:true,x:0,z:-.7,g:.15,loop:true});
  await say('t1',{radio:true,fix:true,x:0,z:-.7,wet:.025},{gap:.21});
  // The recording is an original. Preserve the silence that separates
  // the subjects, with time to imagine the next name.
  await wait(.79);await say('t2',{radio:true,fix:true,x:0,z:-.7,wet:.025},{gap:.13});hiss.stop(.12);
  await wait(1.46);await say('t3',null,{gap:.045});await wait(.94);
  // He is in the archive, between you and the service hatch. Nobody says so: you can hear him.
  {const far=play('captain_whistle',{x:3,z:-24,g:1.2,ref:7,wet:.5,mode:'poi'});await wait(2.2);far.stop(.4);}
  await quietCrossing({
    rects:[[-3,3,-12,2],[-7,7,-31,-11],[6,11,-20,-15],[-12,-6,-27,-22],[2,5.5,-42,-30]],
    zones:[{name:'Safe chamber',test:(x,z)=>z>-11,surface:'metal',stepWet:.35,room:[.84,.23,1950,.016]},{name:'Shelves',test:(x,z)=>Math.abs(x)>6.5,surface:'wood',stepWet:.12,room:[.4,.16,1900,.012]},
      {name:'Stone archive',test:(x,z)=>z>-30.5,surface:'metal',stepWet:.85,room:[.65,.3,2250,.03]},{name:'Service passage',test:()=>true,surface:'stone',stepWet:.3,room:[.7,.36,4600,.012]}],
    start:{x:0,z:.8},goal:{x:3.7,z:-40.4},sound:'ns6_hatch_locator',soundGain:1.3,every:4.6,
    posts:[{x:-5,z:-15},{x:5,z:-21},{x:-5,z:-28},{x:5,z:-21}],cover:{sound:'vault_drier',x:9,z:-17,on:[5,6.6],off:[3.2,4.8],g:1.8},
    manners:['captain'],inside:(x,z)=>z<-9.5&&z>-33,back:{x:0,z:-6,h:0},hint:null,voice:{who:['cv_1','cv_2'],calm:'cv_3'}});
  // The hatch out. It hasn't been oiled, and somebody is on the other side of it.
  await easeDoor({near:{room:[.7,.36,4600,.012],surface:'stone'},far:{room:[2.6,.5,2600,.05],surface:'stone',deep:16},posts:[{x:-3,z:-6},{x:3.2,z:-10}],
    manners:['mutter_b','hum_b'],cover:{sound:'vault_drier',x:4,z:-8,g:1.8,on:[3.6,4.8],off:[2.8,3.8]},beyond:{sound:'ward_clock',x:-1.5,z:-11,g:.9}});
  play('captain_whistle',{fix:true,x:-.35,z:1.1,g:.73,ref:3,wet:.13,mode:'poi'});
  await wait(1.286);world.phase='complete';silence(.097);await wait(.42);
} });

// ------------------------------------------------------------------ the fight: free-moving, audio-first arena
const FIGHTFX=['swoop','charge','zap','grab','clang','rattle','whiff','punch0',
  'duel_hit','duel_snare','duel_air','guard_lift','duel_draw','duel_drop','duel_set','duel_break',
  'breath','chain','bump','woosh','heart','slap0','slap1','slap2',
  'step0','step1','step2','step3','step4',...BOOTS];
const COMBAT_LINES=['cf1','cf2','cf3','cf4','cf5','cf6','cf7','cf8','cf9','cf10','cf11','cf12','cf13'];
// Narration assets are indexed by the voice-authoring pass. The text fallback
// preserves the control semantics during development, never old QTE instructions.
const COMBAT_TEXT={
cf1:'Keep your feet moving. Hold step left or right to circle, advance to close the gap, retreat to make space. Listen to my footsteps, not the music.',
cf2:"I'm going to swing. Hold guard when you hear the rush of air. Don't tap. Keep it up until the blow passes.",
cf3:"That crackle is a charged blow. A guard won't stop it. Retreat or move sideways until it misses.",
cf4:'Hear the chains? Move out of the way before I reach you. Keep moving across my path.',
cf5:"When my armour rattles, I'm open. Advance until I'm close, then strike. Take one clean hit and get out. Don't swing at thin air.",
cf6:"That's it. Remember: listen, make room, get close when they're open. Now use it for real.",
cf7:'Listen for my steps. Try moving first.',
cf8:"Breathe. You're not on a timer. Move, guard, let your strength come back, then strike when you're close.",
cf9:'That is the Captain. Keep moving. Rushing air means guard. Electricity or chains means move away. Hear the rattle? Close the gap and strike.',
cf10:"He's coming after you now. Keep circling. Don't stay in his path.",
cf11:"He's faster and changing direction. Listen for his boots. Let the blow miss, get close, then strike.",
cf12:"You've got another chance. Take your time, use your feet. Guard when it's close, and listen for the opening.",
cf13:"He's shaken. Get close and finish it."
};
for(const id of COMBAT_LINES)if(!L[id])L[id]=[Number(id.slice(2))<=8?'lar':'ear',COMBAT_TEXT[id]];
const combatAsset=id=>PB.index['v_'+id];
async function combatSay(id,pos={fix:true,x:.15,z:-1,g:1.15,wet:.06}){
  if(combatAsset(id))return say(id,pos);
  caption(id);mode('skip');await until(()=>take(['skip']),2.2);mode('none');uncap(id);
}
function combatHint(id){if(combatAsset(id))return bark(id,{fix:true,x:.15,z:-1,g:1.15,wet:.07});caption(id);wait(2.5).then(()=>uncap(id),()=>{});}
// On the practice floor and in the vault, count the distance actually
// covered. Pushing against a wall or holding guard at rest makes no step.
function fightFeet(A,dt,t,guard=false,quiet=false){
  const sx=(held.R?1:0)-(held.L?1:0),sz=(held.B?1:0)-(held.F?1:0),axis=Math.hypot(sx,sz);
  if(!axis)return false;
  const walking=quiet||guard||A.energy<.12;
  const pace=(quiet?1.92:guard?1.58:2.65)*(A.energy<.12?.8:1);
  const p=fightLimit(me.x+sx/axis*pace*dt,me.z+sz/axis*pace*dt);
  const distance=Math.hypot(p.x-me.x,p.z-me.z);
  const blocked=distance<.001||Math.hypot(p.x-A.x,p.z-A.z)<.73;
  if(blocked){
    if(t>A.wallAt){A.wallAt=t+.84;me_('bump',quiet?.12:.20);}
    return false;
  }
  me.x=p.x;me.z=p.z;A.travel+=distance;A.stride+=distance;
  if(A.stride>=(walking?.692:.786)){
    A.stride-=walking?.692:.786;
    A.stepSide*=-1;
    footstep(A.stepSide,{surface:'stone',run:!walking,g:quiet?.695:A.state==='windup'?.64:.83,wet:.095});
  }
  return true;
}
const fightLimit=(x,z)=>({x:clamp(x,-5.2,5.2),z:clamp(z,-4.3,4.3)});
function moveOpponent(A,x,z,speed,dt){
  const dx=x-A.x,dz=z-A.z,l=Math.hypot(dx,dz);
  if(l<.014)return;
  const step=Math.min(l,speed*dt),p=fightLimit(A.x+dx/l*step,A.z+dz/l*step);
  if(Math.hypot(p.x-me.x,p.z-me.z)<.68)return;
  const moved=Math.hypot(p.x-A.x,p.z-A.z);
  if(moved<.001)return;
  A.enemyStride+=moved;A.x=p.x;A.z=p.z;
  if(A.enemyStride>=.737){
    A.enemyStride-=.737;A.lead*=-1;
    const n=A.training?'step'+Math.floor(Math.random()*5):pick(BOOTS);
    const easy=A.state==='footwork';
    const g=(easy?.73:A.state==='windup'?.47:.97)*(1-.39*PB.give);
    const boot=fx(n,{x:A.x-dz/l*.116*A.lead,z:A.z+dx/l*.116*A.lead,y:-1.38,
      ref:4,g,mode:'poi',wet:easy?.14:.092,rate:clamp(.943+.052*(speed-1.4),.919,1.088)});
    A.boot=boot;
  }
}
// Safe footwork during a conversation. Lara's boots move from side to
// side. The Captain walks around us. Their voices follow their feet.
// The first duel starts from the ground the player actually chose.
function footwork(training){
  const A={training,x:training?.34:1.38,z:training?-1.22:4.21,state:'footwork',
    stride:.42,travel:0,stepSide:1,enemyStride:.31,lead:1,wallAt:0,energy:1};
  const start=now();
  let mark=null;
  mode('spar');
  const off=tick((dt,t)=>{
    if(S.mode!=='spar')return;
    dt=Math.min(.065,dt);fightFeet(A,dt,t,false,true);
    while(take('LRFB')){ /* Movement follows held input only. */ }
    if(mark){
      const aim=mark(t-start);
      moveOpponent(A,aim.x,aim.z,aim.speed||1.71,dt);
    }
    S.world.footwork={x:A.x,z:A.z,travel:A.travel,playerX:me.x,playerZ:me.z};
    for(const s of PB.srcs){
      if(!s.stopping&&s.voiceLane==='script'&&s.voiceRole===(training?'lar':'mask')){
        s.x=A.x;s.z=A.z;
      }
    }
  });
  return {A,move(fn){mark=fn;},voice:(g,wet=.08)=>({x:A.x,z:A.z,g,ref:5,wet}),
    stop(){off();mode('none');}};
}
function arena({phase=0,training=false,kindOnly=null,hp=8,foe=6,assist=0,origin=null}={}){
  const A={phase,training,kindOnly,hp,maxHP:hp,foe,maxFoe:foe,energy:1,
    x:origin?.x??0,z:origin?.z??-3.9,state:'approach',kind:null,
    blocked:0,evades:0,hits:0,misses:0,damage:0,travel:0,guardTime:0,attackAt:0,attempts:0,finished:false,
    recoverUntil:0,windEnd:0,tele:null,stride:origin?.stride??.37,stepSide:origin?.stepSide??1,
    enemyStride:origin?.enemyStride??.34,lead:origin?.lead??1,openAt:0,heartAt:0,nextCue:0,
    orbit:Math.random()<.5?-1:1,target:null,breathAt:0,wallAt:0,wasGuard:false,attackNumber:0,
    start:now(),activeTime:0,helping:false,helpUntil:0,helpVoice:null,queued:0};
  if(!origin)put(0,0);
  const d=()=>Math.hypot(A.x-me.x,A.z-me.z);
  const position=()=>({x:A.x,z:A.z,mode:'poi',wet:.091});
  const played=new Set();
  const cap=$('cap');
  let result='';
  function cue(text){
    if(!S.caps||cap.dataset.id)return;
    if(cap.textContent!==text)cap.textContent=text;
  }
  function announce(){
    const dx=A.x-me.x,dz=A.z-me.z;
    const heading=Math.abs(dx)>Math.abs(dz)*1.55?(dx<0?'Left':'Right'):
      Math.abs(dz)>Math.abs(dx)*1.83?(dz<0?'Ahead':'Behind'):
      (dz<0?'Ahead':'Behind')+(dx<0?' left':' right');
    if(A.state==='windup'){
      const action={swing:'Rush of air',charge:'Electric crackle',grab:'Chain'}[A.kind];
      cue(heading+' · '+action);
    }else if(A.state==='recover'){
      cue(heading+' · Armour rattling'+(d()<=2.125?' close by':''));
    }else if(A.state==='contact'||A.state==='reset')cue(result);
    else if(A.state==='approach')cue(heading+' · Footsteps');
  }
  function track(s){
    for(const src of played)if(src.dead||src.stopping)played.delete(src);
    played.add(s);return s;
  }
  const sound=(n,g=1,extra={})=>track(fx(n,{...position(),g,...extra}));
  const close=(n,g)=>track(me_(n,g));
  const sequence=phase===0?['swing','swing','charge','swing','grab']:phase===1?
    ['grab','charge','swing','grab','swing']:['charge','swing','grab','swing','charge','grab'];
  const nextKind=()=>kindOnly||sequence[A.attackNumber%sequence.length];
  const enemyMove=(x,z,speed,dt)=>moveOpponent(A,x,z,speed,dt);
  function warn(t){
    const duration=A.windDuration;
    A.windEnd=t+duration;A.windStart=t;
    A.boot?.stop(.04);
    const name={swing:'swoop',charge:'charge',grab:'grab'}[A.kind];
    // Each weapon has one evolving gesture. Longer safe reaction windows
    // don't turn it into a new, lower-pitched cue on every difficulty.
    A.tele=sound(name,A.kind==='charge'?1.34:1.43,{ref:4,wet:.045,
      rate:clamp(1.25/(duration-.042),.767,1.24),priority:'critical'});
    PB.musicVol(.18,.12);
  }
  function telegraph(t){
    A.kind=nextKind();A.attackNumber++;A.attempts++;A.state='windup';A.target={x:me.x,z:me.z};
    A.windDuration=(training?1.75:phase===2?1.32:phase===1?1.5:1.65)*soft()+assist*.14;
    warn(t);
  }
  function rattle(t){
    A.strikeFrom=t+.222;
    A.opening?.stop(.04);
    A.opening=sound('rattle',1.53,{ref:4.8,wet:.084,priority:'critical'});
    A.nextCue=t+1.106;
  }
  function recover(t){
    A.state='recover';A.openAt=t;
    A.recoverUntil=t+(training?3.8:phase===2?2.53:2.87)*soft()+assist*.28;
    rattle(t);
    // Release any one-finger evade when the armour falls away. A real
    // key or a second finger remains under the player's direct control.
    for(const k of 'LRFB')releaseLatch(k);
  }
  function reset(t){
    A.opening?.stop(.05);A.state='reset';A.start=t;A.kind=null;
    A.orbit*=-1;A.queued=0;
  }
  function impact(t){
    const kind=A.kind,dist=d(),offset=Math.hypot(me.x-A.target.x,me.z-A.target.z);
    A.tele?.stop(.044);A.tele=null;
    const hit=dist<(kind==='grab'?1.55:kind==='charge'?2.05:1.72)&&offset<(kind==='grab'?1.3:kind==='charge'?1.45:1.75);
    const guarding=held.G&&A.energy>.12;
    // The weapon lands first. There is a real gap between hearing the
    // result and hearing the plates separate. A failed block gives no
    // false 'open' signal. A well-timed dodge works for any weapon.
    A.state='contact';A.openAt=t+.322;A.exposed=true;
    if(!hit){
      A.evades++;result='Missed you';sound('whiff',1.04);
    }else if(kind==='swing'&&guarding){
      A.blocked++;result='Blocked';A.energy=Math.max(0,A.energy-.117);
      sound('clang',1.21,{ref:4,wet:.078});
    }else{
      A.exposed=false;A.damage++;result='You were hit';
      if(!training)A.hp=Math.max(0,A.hp-(kind==='swing'?1:2));
      A.energy=Math.max(.12,A.energy-.08);
      sound(kind==='charge'?'zap':kind==='grab'?'duel_snare':'duel_hit',1.05,
        {fix:true,x:clamp((A.x-me.x)*.30,-.55,.55),z:-.28,wet:.04});
    }
    releaseLatch('G');PB.musicVol(.32,.38);
  }
  function strike(t){
    if(t<A.attackAt||A.finished)return;
    // Keep the first plate clacks audible even on an exceptionally
    // fast tap. Accept one buffered counter after contact. Repeat can
    // interrupt that buffer and will then request a fresh decision.
    if(A.state==='contact'){
      if(A.exposed&&A.openAt-t<=.185)A.queued=A.openAt+.46;
      return;
    }
    if(A.state==='recover'&&t<A.strikeFrom){A.queued=A.strikeFrom+.227;return;}
    if(A.state==='reset')return;
    if(A.energy<.163){
      if(t>A.breathAt){A.breathAt=t+1.53;close('duel_air',.68);}
      return;
    }
    A.attackAt=t+.542;A.energy-=.163;A.queued=0;
    // A small lunge is part of the blow. It cannot travel through the
    // opponent. A longer approach belongs to the player's own feet.
    const dist=d(),dx=A.x-me.x,dz=A.z-me.z;
    if(dist<2.14&&dist>.79){
      const v=Math.min(.414,dist-.79),p=fightLimit(me.x+dx/dist*v,me.z+dz/dist*v);
      me.x=p.x;me.z=p.z;
    }
    if(d()>1.8){
      A.misses++;close('whiff',.61);return;
    }
    const interrupt=!training&&A.state==='windup'&&A.kind==='swing'&&
      d()<1.23&&t<A.windEnd-.4&&t>A.windStart+.18;
    if(A.state==='recover'||interrupt){
      A.hits++;result='You land a blow';A.foe=Math.max(0,A.foe-1);
      A.tele?.stop(.045);A.tele=null;
      sound('punch0',1.34,{wet:.083,ref:4});
      const r=d();
      if(r>.01){
        const p=fightLimit(A.x+(A.x-me.x)/r*.43,A.z+(A.z-me.z)/r*.43);
        A.x=p.x;A.z=p.z;
      }
      for(const k of 'LRFBG')releaseLatch(k);
      A.energy=Math.min(1,A.energy+.071);
      reset(t);
      if(A.foe<=0){A.finished=true;A.state='won';}
    }else{
      A.misses++;
      close('guard_lift',.69);A.energy=Math.max(0,A.energy-.046);
    }
  }
  const oldReplay=S.replayAction;
  // Asking for help is safe at any point, including after a sidestep
  // when the chain has already started moving towards the old target.
  function battleRepeat(){
    if(S.mode!=='arena'||A.finished||A.helping||!S.aid)return;
    const hasVoice=combatAsset(S.aid);
    const v=hasVoice?bark(S.aid,{fix:true,x:.15,z:-1,g:1.18,wet:.055,priority:'critical'}):null;
    if(hasVoice&&!v?.dur)return;
    clearInput();A.queued=0;A.boot?.stop(.04);
    for(const src of played)if(!src.stopping&&!src.dead)src.stop(.04);
    A.tele=A.opening=null;
    if(!hasVoice)combatHint(S.aid);
    A.helpVoice=v;A.helpStart=now();A.helping=true;A.helpUntil=now()+(v?.dur||2.5)+.17;PB.musicVol(.12,.1);
    if(S.world?.combat)S.world.combat.helping=true;
  }
  S.replayAction=battleRepeat;
  function report(t){
    announce();
    S.world.combat={phase:A.phase+1,training:A.training,kind:A.kind,state:A.state,
      x:A.x,z:A.z,playerX:me.x,playerZ:me.z,distance:d(),
      hp:A.hp,maxHP:A.maxHP,foe:A.foe,maxFoe:A.maxFoe,energy:A.energy,blocked:A.blocked,
      evades:A.evades,hits:A.hits,misses:A.misses,damage:A.damage,travel:A.travel,
      attempts:A.attempts,activeTime:A.activeTime,helping:A.helping,guard:A.wasGuard,
      remaining:Math.max(0,(A.state==='windup'?A.windEnd:A.state==='recover'?A.recoverUntil:A.state==='contact'?A.openAt:0)-t)};
  }
  const off=tick((dt,t)=>{
    if(S.mode!=='arena'||A.finished)return;
    if(A.helping){
      if(t<A.helpUntil)return;
      A.helping=false;A.helpVoice=null;clearInput();
      const spent=t-A.helpStart;
      for(const key of ['start','attackAt','openAt','heartAt','nextCue','breathAt','wallAt','recoverUntil']){
        if(A[key]>0)A[key]+=spent;
      }
      if(A.state==='windup')warn(t);
      else{
        if(A.state==='recover'){
          A.recoverUntil=Math.max(A.recoverUntil,t+2.08*soft());rattle(t);
        }
        PB.musicVol(.39,.4);
      }
      report(t);return;
    }
    dt=Math.min(dt,.068);A.activeTime+=dt;
    const guard=!!held.G&&A.energy>.123;
    if(guard&&!A.wasGuard)close('guard_lift',.56);
    A.wasGuard=guard;
    const moving=fightFeet(A,dt,t,guard);
    if(guard){
      A.guardTime+=dt;
      A.energy=Math.max(0,A.energy-dt*.081);
    }else if(!held.G){
      A.energy=Math.min(1,A.energy+dt*(moving?.216:.324));
    }else if(t>=A.breathAt){
      A.breathAt=t+1.52;close('duel_air',.65);
    }
    if(!training&&A.hp<3&&t>A.heartAt&&A.state==='reset'){
      A.heartAt=t+1.62;close('heart',.27);
    }
    let p;
    while((p=take('LRFBGA'))){if(p.k==='A')strike(t);}
    if(A.finished){A.tune?.stop(.05);report(t);return;}
    // The captain whistles while he circles, and stops when he means to hit you.
    if(S.scene===9){
      const circling=A.state==='approach'||A.state==='reset';
      if(!circling){A.tune?.stop(.07);A.tune=null;}
      else if(!(A.tune&&!A.tune.dead)&&PB.focus<.35)A.tune=fx('captain_whistle',{...position(),g:1.05,ref:4.5});
      if(A.tune){A.tune.x=A.x;A.tune.z=A.z;}
    }
    if(A.state==='approach'){
      const dx=me.x-A.x,dz=me.z-A.z,r=Math.hypot(dx,dz),kind=nextKind();
      const wanted=kind==='swing'?1.483:kind==='charge'?1.93:1.688;
      if(r>wanted+.125){
        const speed=training?1.64:phase===2?2.36:1.97;
        enemyMove(me.x-dx/r*wanted,me.z-dz/r*wanted,speed,dt);
        if(phase>0&&!training&&r>2.15&&r<4.48){
          enemyMove(A.x+dz/r*A.orbit,A.z-dx/r*A.orbit,phase===2?.84:.54,dt);
        }
      }else if(t>A.start+.57)telegraph(t);
    }else if(A.state==='windup'){
      const k=clamp((t-A.windStart)/A.windDuration,0,1);
      if(A.kind!=='swing'&&k>.54){
        enemyMove(A.target.x,A.target.z,(A.kind==='grab'?3.65:3.16)*(phase===2?1.18:1),dt);
      }
      if(A.tele){A.tele.x=A.x;A.tele.z=A.z;}
      if(t>=A.windEnd)impact(t);
    }else if(A.state==='contact'&&t>=A.openAt){
      if(A.exposed)recover(t);else reset(t);
    }else if(A.state==='recover'){
      if(t>=A.recoverUntil){result='Guard up again';reset(t);}
      else if(t>A.nextCue&&A.recoverUntil-t>.88)rattle(t);
      if(A.state==='recover'&&t>=A.strikeFrom&&
        (A.queued>=t||held.A&&t>=A.attackAt))strike(t);
    }else if(A.state==='reset'){
      // One clean hit per opening. An opponent needing another pass
      // takes a real step away and circles before committing again.
      const r=d();
      if(t-A.start>.243&&t-A.start<.89&&r>.01){
        const u=(A.x-me.x)/r,v=(A.z-me.z)/r;
        const back=r<2.62?1:.06,side=phase===2?.95:.59;
        enemyMove(A.x+u*back-v*A.orbit*side,A.z+v*back+u*A.orbit*side,training?1.54:1.81,dt);
      }
      if(t-A.start>1.04){A.state='approach';A.start=t-.18;}
    }
    if(A.hp<=0){A.finished=true;A.state='down';}
    report(t);
  });
  A.stop=()=>{
    off();cue('');A.tune?.stop(.1);A.tele?.stop(.062);A.helpVoice?.stop(.05);A.opening?.stop(.065);
    if(S.replayAction===battleRepeat)S.replayAction=oldReplay;
    PB.musicVol(.4,.3);
  };
  return A;
}
const combatAssets=(first,last)=>V(...COMBAT_LINES.slice(first-1,last)).filter(n=>PB.index[n]);
// ------------------------------------------------------------------ 8. a lesson, remembered
SC.push({name:"Lara's lesson",need:()=>[...V('q0','qs',/^nf_lara_/,/^nf_learn_/,/^n3f_train_/),...combatAssets(3,3),...combatAssets(7,7),...FIGHTFX,'wind','fire','vault','ok','good','captain_whistle'],async go(){
  put(0,0);await stand([1.3,.35,2400,.02],[-3.5,3.5,-4,8]);
  const vault=play('vault',{mode:'bed',loop:true,g:.20});
  // The Captain has followed us from the safe. The whistle and the player's
  // breath establish why the memory arrives, before anyone explains it.
  const wh=play('captain_whistle',{x:1.1,z:6.5,g:.62,ref:4,wet:.42,mode:'poi'});
  me_('breath',.36);await wait(Math.min(wh.dur,1.30));wh.stop(.18);
  if(!S.practice&&store.get('combatV2Learned',false)){
    S.aid='qs';await say('qs',null,{skip:false,gap:.10});mode('choice',['Train with Lara','Go to the fight']);
    const p=await chosen();mode('none');S.aid=null;
    if(p.k==='R'){vault.stop(.20);return;}
  }
  await say('q0',null,{gap:.08});vault.stop(.54);await wait(.30);
  me_('woosh',.18);await wait(.26);await stand([.5,.12,5000,.03],[-6.5,6.5,-6,5.5],{high:3,wall:'brick',open:'courtyard'});
  const wind=play('wind',{mode:'bed',loop:true,g:.055});
  const fire=play('fire',{x:3.2,z:-2.8,g:.26,loop:true,wet:.06});
  const lar={fix:true,x:.1,z:-.98,g:1.16,wet:.05};
  // The memory starts in close conversation. As Lara retreats from
  // the fire, the listener can follow or put space between them.
  await wait(.27);await say('nf_lara_shake',lar,{gap:.04});
  await say('nf_lara_cold',null,{gap:.02});await say('nf_lara_no',lar,{gap:.27});
  await say('nf_lara_stay',null,{gap:.38});
  fire.fade(.10,.35);wind.fade(.035,.3);
  S.world={combat:null,phase:'lesson'};
  let reached=false,coached=false,praised=false;
  const passed=new Set();
  const drills=[
    {line:'nf_learn_guard',kind:'swing',test:a=>a.blocked>=1},
    {line:'cf3',kind:'charge',test:a=>a.evades>=1},
    {line:'nf_learn_chain',kind:'grab',test:a=>a.evades>=1},
    {line:'nf_learn_open',kind:'swing',test:a=>a.hits>=1}
  ];
  async function movement(again=false){
    S.aid='nf_learn_steps';S.world.combat=null;
    const mat=footwork(true);
    try{
      mat.move(t=>({x:Math.sin(t*.91)*2.18,z:-2.12+.25*Math.cos(t*1.16),speed:1.34}));
      if(!again)await say('nf_lara_listen',mat.voice(1.29),{gap:.096});
      await say('nf_learn_steps',mat.voice(1.38),{gap:.09});
      // There is no enemy, loss of stamina or incoming strike here.
      // Time spent replaying the coach never consumes practice time.
      const old=S.replayAction;
      let active=0,last=now(),hinted=false;
      S.replayAction=()=>bark('nf_learn_steps',mat.voice(1.39));
      try{
        await until(()=>{
          const t=now(),dt=t-last;last=t;
          const talking=activeSpeech().length>0;
          if(!talking)active+=dt;
          const skip=take('skip');
          if(skip)for(const src of activeSpeech())if(src.voiceLane==='hint')src.stop(.04);
          if(!hinted&&active>4.7&&!talking&&mat.A.travel<1.6){
            hinted=true;bark('cf7',mat.voice(1.28));
          }
          return mat.A.travel>=1.6||active>=13;
        });
      }finally{S.replayAction=old;}
      for(const v of activeSpeech())if(v.voiceLane==='hint')v.stop(.05);
      reached=mat.A.travel>=1.6;
    }finally{mat.stop();}
  }
  // No words. She walks off into the dark, stops, and walks again. Stay within an arm of her: you'll know, because
  // that close you can hear her breathe.
  async function keepUp(){
    const mat=footwork(true),A=mat.A;S.aid='cf7';let spot={x:-3,z:-2.6},rest=0,close=0,active=0,last=now(),breath=0;
    try{
      mat.move(()=>{
        const t=now();
        if(Math.hypot(spot.x-A.x,spot.z-A.z)<.2){
          if(!rest)rest=t+rnd(1.1,2);
          else if(t>rest){rest=0;let k=0;do{spot={x:rnd(-4.6,4.6),z:rnd(-3.8,3.8)};}while(++k<20&&(Math.hypot(spot.x-A.x,spot.z-A.z)<3||Math.hypot(spot.x-me.x,spot.z-me.z)<1.6));}
        }
        return {...spot,speed:1.5};
      });
      await until(()=>{
        const t=now(),dt=Math.min(.1,t-last);last=t;take('skip');
        if(activeSpeech().length)return false;
        active+=dt;
        if(Math.hypot(A.x-me.x,A.z-me.z)<1.9){close+=dt;if(t>breath){breath=t+1.9;fx('breath',{x:A.x,z:A.z,g:.62,ref:2.4,wet:.05,mode:'poi'});}}
        S.world.close=close;return close>=9||active>=32;
      });
    }finally{mat.stop();}
    if(close>=9){fx('guard_lift',{...lar,g:.7,mode:'poi'});await wait(.5);praised=true;await say('nf_lara_good',lar,{gap:.12});}
  }
  // The last of the lesson is a bout: anything, in any order, and nobody says what is coming.
  async function bout(){
    S.aid='nf_learn_open';S.world.combat=null;fx('duel_draw',{...lar,g:.8,mode:'poi'});await wait(.6);mode('arena');
    const A=arena({training:true,hp:20,foe:999});
    try{await until(()=>!A.helping&&((A.attempts>=5&&A.state==='reset')||A.activeTime>=34));}finally{A.stop();mode('none');}
    await wait(.5);
  }
  async function drill({line,kind,test}){
    S.aid=line;S.world.combat=null;
    // Relate the new word to a sound before the first live trial.
    // No timer, attack or defence is running during this demonstration.
    const sample={charge:'charge',grab:'grab',swing:line==='nf_learn_guard'?'swoop':'rattle'}[kind];
    const demo=fx(sample,{fix:true,x:.36,z:-1.44,g:1.15,mode:'poi',wet:.064,ref:4});
    await wait(demo.dur+.109);
    await combatSay(line,lar);mode('arena');
    const A=arena({training:true,kindOnly:kind,hp:20,foe:999});
    let success=false;
    try{
      await until(()=>test(A)||(!A.helping&&((A.attempts>=5&&A.state==='reset')||A.activeTime>=32)));
      success=test(A);
    }finally{A.stop();mode('none');}
    // Let the glove, guard or clean pass be the immediate answer.
    await wait(.419);
    if(!success){
      if(!coached){coached=true;await say('nf_lara_retry',lar,{gap:.08});}
      else{me_('duel_air',.32);await wait(.20);}
    }else{
      passed.add(line);
      if(!praised){praised=true;await say('nf_lara_good',lar,{gap:.12});}
    }
  }
  await movement();
  await keepUp();
  for(const d of drills)await drill(d);
  // No mastery announcement for a player who hasn't actually met the goals.
  // Offer one untimed, voluntary remedial round that repeats ONLY missed
  // tasks; progress through the story is not held hostage to it.
  if(!reached||passed.size!==drills.length){
    S.aid='n3f_train_choice';await say('n3f_train_choice',lar,{skip:false,gap:.15});
    mode('choice',['Practise missed skills','Move on']);const again=await chosen();
    mode('none');S.aid=null;
    if(again.k==='L'){
      if(!reached)await movement(true);
      for(const d of drills)if(!passed.has(d.line))await drill(d);
    }
  }
  await bout();
  S.aid=null;
  const mastered=reached&&passed.size===drills.length;
  if(mastered){
    await combatSay('nf_learn_done',lar);
    await say('n3f_train_ready',null,{gap:.20});
    if(!S.practice)store.set('combatV2Learned',true);
  }else{
    // The player can still fight without a false success message. The
    // existing safety guard for stuck players remains in the boss encounter.
    await combatSay('nf_learn_breathe',lar);
  }
  fire.fade(.20,.40);await wait(.22);
  await say('nf_lara_whatif',null,{gap:.24});await say('nf_lara_stop',lar,{gap:.13});
  // Her last advice pays off when bodily recognition breaks the fight.
  await say('nf_lara_end',lar,{gap:.12});
  fire.stop(.46);wind.stop(.45);await wait(.41);me_('woosh',.16);await wait(.20);silence(.28);
}});


// ------------------------------------------------------------------ 9. the captain
SC.push({name:'The captain',need:()=>[...V('d1','d2','dt2','dt3','dt4','dq1','dq3','dl','m1',/^nf_cap_/,/^n3f_cap_/,'n4f_cap_mix','nf_last_open'),...combatAssets(12,13),...FIGHTFX,'mfight','vault','good','mbox','captain_whistle'],async go(){
  put(0,0);await stand([1.5,.35,3000,.025],[-7,7,-11,6],{high:6.5});
  const room=play('vault',{mode:'bed',loop:true,g:.16});
  // The vault has room to move before the guard closes in. Put the
  // Captain's whistle, speech and feet on the same body. Only footsteps
  // change the player's position, which carries into the first exchange.
  S.world={combat:null,phase:'approach'};S.aid='n3f_cap_guard';
  const entry=footwork(false);
  // His lullaby, long enough each time to be known by, as he walks from one side of you to the other.
  const lullaby=async(secs,from,to)=>{
    const wh=play('captain_whistle',{...from,g:1,ref:4.5,wet:.28,mode:'poi'}),begun=now();
    const off=tick(()=>{const u=clamp((now()-begun)/secs,0,1);wh.x=from.x+(to.x-from.x)*u;wh.z=from.z+(to.z-from.z)*u;});
    try{await wait(secs);}finally{off();wh.stop(.12);}
  };
  try{
    await say('m1',{x:-5,z:-10,y:5,g:.98,ref:7,wet:.72},{gap:.10});
    entry.move(()=>({x:1.22,z:2.11,speed:1.09}));
    const wh=play('captain_whistle',{x:entry.A.x,z:entry.A.z,g:1,ref:4.5,wet:.24,mode:'poi'});
    const approachWhistle=tick(()=>{wh.x=entry.A.x;wh.z=entry.A.z;});
    try{await wait(5.6);}finally{approachWhistle();wh.stop(.083);}
    await say('d1',entry.voice(1.39,.18),{gap:.07});
    entry.move(()=>({x:2.04,z:-.27,speed:1.17}));
    await lullaby(4.2,{x:1.22,z:2.11},{x:2.04,z:-.27});
    await say('nf_cap_tape',entry.voice(1.36,.124),{gap:.11});
    entry.move(()=>({x:.35,z:-2.47,speed:1.25}));
    await say('nf_cap_names',null,{gap:.17});
    await say('nf_cap_cost',entry.voice(1.37,.10),{gap:.31});
    await say('d2',entry.voice(1.32,.10),{gap:.10});
    fx('duel_draw',{...entry.voice(.89),mode:'poi'});await wait(.51);
  }finally{entry.stop();}
  await combatSay('n3f_cap_guard');
  const mus=play('mfight',{mode:'music',loop:true,g:.18,sync:true});S.world={combat:null,phase:'fight'};
  const HP=[10,8,7][S.diff];let assist=0,retrySpoken=false;
  // One opening now accepts a single clean counter. A baton, charge
  // and then a changing pattern each demand their own response.
  const stages=[
    {style:'baton',kindOnly:'swing',aid:'n3f_cap_guard',foe:3},
    {style:'charge',kindOnly:'charge',aid:'n3f_cap_charge',foe:3},
    {style:'mixed',kindOnly:null,aid:'n4f_cap_mix',foe:5}
  ];
  for(let ph=0;ph<3;ph++){
    if(ph!==0)put(0,0);
    if(ph===1){
      mode('none');mus.fade(.018,.27);room.fade(.10,.24);
      me_('breath',.38);await wait(.24);await lullaby(4.6,{x:-3.6,z:-1.4},{x:0,z:-2.4});
      await say('nf_cap_training',{x:0,z:-2.1,g:1.3,wet:.08},{gap:.16});
      await say('nf_cap_finn',null,{gap:.08});
      fx('duel_draw',{x:0,z:-2.1,g:.72,mode:'poi',wet:.11});await wait(.51);
      await combatSay('n3f_cap_charge');
      mus.speed(1.03,.3);mus.fade(.20,.32);
    }
    if(ph===2){
      mode('none');mus.fade(.015,.24);room.fade(.08,.26);await wait(.32);await lullaby(4.6,{x:3.4,z:-1.2},{x:0,z:-2.3});
      if(S.freed===false){
        await say('dq3',{x:0,z:-2.1,g:1.3,wet:.08},{gap:.42});
        await say('nf_cap_locked',null,{gap:.32});
      }
      await say('dt2',{x:0,z:-2.1,g:1.3,wet:.10},{gap:.10});
      if(bellsFound().length>=3){await tune(TUNE);await wait(.5);await say('dt4',{x:0,z:-2.4,g:1.26,wet:.12},{gap:.4});}
      if(S.freed===true){
        // The unlocked door earlier gives this individual a real action and
        // the player a shorter third phase. No tally or reward announcement.
        fx('slap0',{x:-7,z:-4,g:1.03,mode:'poi'});await wait(.20);
        fx('slap1',{x:-4.2,z:-3,g:1.08,mode:'poi'});await wait(.13);
        fx('slap2',{x:-2.1,z:-2.1,g:1.16,mode:'poi'});await wait(.12);
        await say('dq1',{x:-1.5,z:-2,g:1.39,wet:.14},{gap:.06});
        fx('duel_drop',{x:.5,z:-1.8,g:1.14,mode:'poi'});
        await wait(.77);await say('nf_cap_husk',null,{gap:.09});
        await say('nf_cap_go',null,{gap:.04});
        fx('slap1',{x:-3.3,z:1.8,g:.64,mode:'poi'});await wait(.12);
        fx('slap0',{x:-5.5,z:4.3,g:.45,mode:'poi'});await wait(.20);
      }
      await combatSay('n4f_cap_mix');mus.speed(1.07,.3);mus.fade(.23,.30);
    }
    const stage=stages[ph];
    // Difficulty scales the number of openings modestly; different counters,
    // not a health sponge, distinguish the chapters. The husk's concrete
    // intervention still removes two openings and changes the fight outcome.
    const base=stage.foe-(S.diff===0?1:0)+(S.diff===2?1:0)-(ph===2&&S.freed===true?2:0)-(ph===2&&bellsFound().length>=3?1:0);
    let remaining=base,origin=ph===0?entry.A:null;
    for(;;){
      S.aid=stage.aid;S.world={combat:null,phase:'fight',style:stage.style};mode('arena');
      const A=arena({phase:ph,kindOnly:stage.kindOnly,hp:HP+assist,foe:remaining,assist,origin});origin=null;
      try {await until(()=>A.finished);}
      finally {A.stop();mode('none');}
      remaining=A.foe;
      if(A.state==='won'){
        if(ph!==2){
          mus.fade(.025,.22);await wait(.34);
          fx('duel_set',{x:A.x,z:A.z,g:.73,mode:'poi',y:-1.29,wet:.10});await wait(.32);
        }
        break;
      }
      S.falls++;assist=Math.min(5,assist+1);mus.fade(.012,.20);me_('duel_drop',.75);await wait(.79);
      // The first fall is characterful; repeat failures retain progress and
      // immediately restore control rather than playing the same taunt.
      if(!retrySpoken){
        retrySpoken=true;await say('dt3',{x:0,z:-1.4,g:1.16},{gap:.23});
        await say('dl',null,{gap:.04});await combatSay('cf12');
      }else {me_('breath',.43);await wait(.24);}
      mus.fade(.18+ph*.023,.30);remaining=Math.max(1,remaining);
    }
  }
  // The lullaby that opened the vault is heard again when both bodies stop.
  // Give this change in the Captain's voice its own time: nobody identifies
  // him yet, and the final free-moving attack is still dangerous.
  mode('none');mus.fade(0,.30);room.fade(.045,.36);put(0,0);
  await wait(.33);const memoryBox=play('mbox',{fix:true,x:.04,z:-.72,g:.58,wet:.14,mode:'poi'});
  await wait(Math.min(memoryBox.dur,3.10));memoryBox.stop(.28);await wait(.25);
  await say('nf_cap_tune',null,{gap:.26});
  if(bellsFound().length<3)await say('dt4',{x:0,z:-1.6,g:1.26,wet:.08},{gap:.48});
  await say('nf_cap_wait',{x:0,z:-1.6,g:1.14,wet:.07},{gap:.36});
  await combatSay('cf13');
  for(;;){
    S.world={combat:null,phase:'fight',style:'last-grab'};S.aid='nf_last_open';mode('arena');const last=arena({phase:1,kindOnly:'grab',hp:HP+assist,foe:1,assist:2+assist});
    try {await until(()=>last.finished);}finally {last.stop();mode('none');}
    if(last.state==='won')break;
    S.falls++;assist=Math.min(5,assist+1);
    if(!retrySpoken){retrySpoken=true;await combatSay('cf12');}
    else {me_('breath',.42);await wait(.18);}
  }
  S.aid=null;mus.stop(.18);room.fade(.035,.28);
  // No second canned strike: the successful combat action is what cracks
  // the Captain's armour and leaves him on the ground.
  const down=S.world.combat;
  await wait(.256);fx('duel_break',{x:down.x,z:down.z,g:.92,mode:'poi',wet:.21});await wait(.483);
  fx('duel_drop',{x:down.x,z:down.z,y:-1.08,g:1.21,mode:'poi',wet:.20});await wait(.975);
  room.stop(.42);await wait(.34);
}});


// ------------------------------------------------------------------ 10. the choice, and what it costs
// Space or a tap lets the listener lean closer after the fight or
// start the cassette themselves. Both moments can also unfold hands-free.
// Keep a natural gap even with automatic listening on. Only a marked
// environmental detail can opt in. Cassette transport and the final
// encounter still wait for a deliberate touch or keypress.
async function listenHere(label,seconds,{detail=false}={}){
  const area=S.area,replay=S.replayAction;
  S.area=label;
  mode('listen',[label]);let requested=false;
  S.replayAction=()=>{requested=true;};
  const selected=await until(()=>requested||take('Z'),seconds);
  mode('none');S.area=area;S.replayAction=replay;
  return !!selected||(detail&&linger);
}
/* Under the credits: the three bells of the first lesson ring once, left to right, and then they are yours to play. */
registerMode('three-bells',[['L','Left bell'],['F','Middle bell'],['R','Right bell']],{ArrowLeft:'L',ArrowUp:'F',ArrowRight:'R'});
async function threeBells(){
  const ring=n=>{const c=play('chime'+n,{fix:true,x:(n-1)*1.5,z:n===1?-1.5:-.7,mode:'poi',ref:4,wet:.5,g:.85,invariant:true,skipMap:true});setTimeout(()=>c.stop(.5),1400);};
  S.world={phase:'bells'};for(const n of [0,1,2]){ring(n);await wait(.62);}
  const from=now();let last=from,rung=0;mode('three-bells');
  while(now()-last<(rung?4:6)&&now()-from<22){let k;if((k=take(['L','F','R']))){k=k.k??k;ring('LFR'.indexOf(k));rung++;last=now();}await wait(.03);}
  mode('none');S.world=null;await wait(.5);return rung;
}
async function blankSide(vehicle){
  const at={fix:true,x:.12,z:-.46,y:-.38,ref:3,wet:.03,mode:'poi'};
  fx('last_case',{...at,g:.63});
  vehicle.fade(.115,.57);
  await say('nf_run_listen',null,{gap:.1});
  S.world={phase:'cassette'};
  S.world.startedByHand=await listenHere('Play tape',2.7);
  fx('last_play',{...at,g:.8});await wait(.68);
  const reels=play('last_spool',{...at,loop:true,g:.73});
  const hiss=play('tapehiss',{...at,loop:true,g:.54});
  // This tape is blank. Leave a little room to find out, including
  // on replay, before anyone names what they have just heard.
  await wait(2.39);
  S.world.ejected=await listenHere('Stop tape',3.49);
  reels.stop(.095);hiss.stop(.112);fx('last_stop',{...at,g:.66});
  await wait(.63);S.world=null;
}
const intimate=['last_breath','last_steady','last_shift','last_reach','last_grasp','last_release',
  'last_alarm','last_glass','last_water','last_offer','last_play','last_spool','last_stop','last_case',
  'chapel_tap0','chapel_tap1','pass_tap0',...V(/^nr_knock_/,'nr_door_phone','nr_door_twice')];
SC.push({name:'Little brother',need:()=>[...ROAD,'tin_jostle0','tin_close','shaun_hand','ep_rail_amb','step0','step1','step2','step3','step4',...BOOTS,...V(/^e[1-57]$/,'h1','h2','h5',/^n[1-7]$/,'z1',/^c[1-6]$/,'x0','x2','x4','t2','lw_nearPerson','hf','hb','hl','hr',/^nf_rec_/,/^nf_finn_/,/^nf_charlie_/,/^nf_choose_/,/^nf_hand_/,/^nf_run_/,/^n3f_hand_/,'n3f_run_radio',/^nr_proof_/),...intimate,'radio_open','tapeon','tapehiss','mdark','vault','quad_idle','wind','captain_whistle','mbox','heart','bell2','cab','bar','ok'],async go(){
  // The vault, with the stair behind you that goes up to the street and the alarm.
  const vault=()=>stand([1.8,.4,2800,.03],[-4.5,4.5,-10.5,2.5],{rects:[[-1.2,1.2,2.5,5],[-28,4,5,17]],zones:[{name:'Outside',test:(x,z)=>z>4.6,surface:'stone',open:true,high:6,room:[.5,.1,5000,.03]}]});
  put(0,0);await vault();
  let room=play('vault',{mode:'bed',loop:true,g:.15});
  const c={x:-.12,z:-1.4,y:-.84,g:1.26,wet:.12},far={x:-1,z:-8.2,y:-.9,g:1.5,ref:5,wet:.34};
  S.world={part:'vault-floor',phase:'recognition'};
  // Lara's lesson. The Captain hears the player's breath before
  // the listener hears his voice. His elbow catches the chain.
  me_('last_breath',.66);
  S.world.leanedIn=await listenHere('Listen',2.84);
  const close=S.world.leanedIn;
  room.fade(.035,.37);fx('last_shift',{...c,mode:'poi',g:close?.78:.61});
  await wait(.398);
  if(close){c.z=-.86;c.y=-.38;c.wet=.06;}
  await say('e1',far,{gap:.14});
  const rise=fx('last_reach',{...far,g:.7,mode:'poi'});await wait(.58);
  await say('e2',far,{gap:.65});rise.stop(.1);
  // Nobody tells you to go to him. He is lying where he fell, and you can hear where.
  {const floor=acousticMap([[-4.5,4.5,-10.5,2.5]],[{name:'The vault',test:()=>true,surface:'stone',stepWet:.6,room:[1.8,.4,2800,.03]}]),body={x:far.x,z:far.z};
    await prep(floor);into(floor);setConfirmGoal(body,1.9,'lw_nearPerson');let free=true;const walk=navigateMap(floor,{free:()=>free,speed:2.4,stepGain:.4});
    S.replayAction=()=>{const p=rel(body.x,body.z).a;bark(Math.abs(p)<.45?'hf':Math.abs(p)>2.2?'hb':p<0?'hl':'hr');};
    const call=callingFrom(floor,body,'last_shift',2.7,{g:1.5,after:.2});mode('walk');
    // Standing still, or lost: say which way he is, now and then.
    let ask=now()+13;
    try{await until(()=>{if(confirmArrival(body,1.9,floor,'lw_nearPerson'))return true;if(now()>ask&&rel(body.x,body.z).d>1.9){ask=now()+13;S.replayAction();}return false;});}
    finally{free=false;call();walk();S.replayAction=null;S.goal=S.nav=null;PB.map=null;mode('none');put(0,0,0);}
    await vault();fx('last_reach',{...c,g:.5,mode:'poi'});await wait(.5);}
  S.between=true;   // no siren starts until he has said what he has to say
  await say('e3',null,{gap:.24});await say('e4',{...c,g:(c.g||1)*1.45,wet:.08},{gap:.65});
  await say('nf_rec_tape',null,{gap:.013});await say('nf_rec_ask',c,{gap:.16});
  await wait(1.1);
  // A cycle from the same distant alarm outside. Let it run down,
  // so there is actual quiet when the player thinks about the answer.
  const alarm=play('last_alarm',{x:-2,z:12,y:5,g:.78,ref:8,wet:.46,mode:'poi'});
  await wait(.45);
  if(close){
    fx('radio_open',{fix:true,x:.49,z:-.12,wet:.018,g:.28});await wait(.162);
    await say('nr_door_phone',null,{gap:.21});
  }else await say('e5',null,{gap:.07});
  // He is hurt and quiet. He waits for the alarm to run down, as anybody would, and speaks before it comes round again.
  await wait(Math.max(0,alarm.startedAt+7.4-now()));await say('nf_charlie_stair',c,{gap:.05});
  fx('last_case',{fix:true,x:.51,z:-.42,y:-.52,g:.65,wet:.06,mode:'poi'});await wait(.304);
  await say('nf_choose_tape',null,{gap:.025});
  await say('nf_charlie_leave',c,{gap:.57});S.between=false;
  // He gets up and goes to the vault door. Find him by his knock, with the alarm behind you.
  S.world={phase:'to-the-door',part:'a'};
  await walkTo({rects:[[-4.5,4.5,-10.5,2.5]],zones:[{name:'The vault',test:()=>true,surface:'stone',stepWet:.6,room:[1.8,.4,2800,.03]}],
    start:{x:0,z:0},goal:{x:3.2,z:-9.4},sound:'pass_tap0',soundGain:1.5,every:2.9,radius:1.7,speed:2.5});
  S.world=null;await vault();
  room.fade(.025,.28);
  // Left and right always mean the same two actions. An earlier
  // recording can be recalled or silenced without accepting either.
  const notes=PB.caseNotes?.state().notes||[];
  const memories=[{key:'Q',line:'t2',label:'Recall the vault'},{key:'E',line:'x2',label:'Recall tape two'}]
    .filter(m=>notes.some(v=>v.logical===m.line&&v.line===m.line&&v.text===L[m.line][1]));
  // A journey from before the interval was saved can still carry the
  // lesson. Give it a natural pair. Never infer it from a chapter number.
  const savedGap=store.get('epic.chapelKnockMs',null);
  const knockGap=store.get('epic.chapelLessonClue',false)===true
    ?(Number.isInteger(savedGap)&&savedGap>=185&&savedGap<=840?savedGap/1000:.32):0;
  const decision=S.world={phase:'decision',memories,knockGap,answered:false};
  S.choiceKind='brothers';S.aid=knockGap?'nr_door_twice':'e7';
  const labels=["Take Charlie's hand",'Take the tape and run'];
  // Mother's words, where she has always stood for this choice.
  await say(S.aid,{fix:true,x:.14,z:.65,g:1.35,wet:.07},{skip:false,gap:.08,answer:{after:.03,labels}});
  const p=await chosen(memories,knockGap?doorReply(decision,c):null);
  const recognised=decision.answered?knockGap:0;
  mode('none');S.aid=S.choiceKind=S.world=null;caption('');
  const hand=S.hand=p.k==='L';
  if(hand){
    fx('last_grasp',{fix:true,x:-.48,z:-.37,y:-.74,g:.78,mode:'poi',wet:.04});await wait(.28);
    await say('nf_hand_trust',null,{gap:.18});
    await say('nf_hand_hold',{fix:true,x:-.13,z:-.56,g:1.2,wet:.07},{gap:.074});
  }else{
    fx('last_release',{fix:true,x:-.76,z:-.57,g:.52,mode:'poi'});
    fx('last_case',{fix:true,x:.38,z:-.36,g:.56,mode:'poi'});
    await wait(.19);
    await say('nf_run_reason',null,{gap:.12});await say('nf_finn_motor',null,{gap:.1});
    await say(recognised?'nr_knock_door':'n1',{x:0,z:2.2,g:1.62,ref:5,wet:.56},{gap:.24});
  }
  // The decision immediately leads into the interactive consequence. No
  // recap of previous choices delays the escape while the alarm is active.
  if(epicFinalEscape){
    alarm.stop(.22);room.stop(.25);await epicFinalEscape(hand,recognised);
    ticks.clear();silence(.25);await wait(.30);put(0,0);PB.map=null;
    // Out in the open again, over the patrol road with him at your side.
    if(hand)await crossRoad({beside:true,hint:null,beyond:'ep_rail_amb'});
  }else {alarm.stop(.5);room.stop(.4);await wait(.4);}
  // Ward evidence stays in the story, but let the branch consequence arrive
  // before its coda. That reflection has different meaning after trust or after
  // discovering what the tape actually contains.
  if(hand){
    await stand([.9,.27,3200,.025],[-6,6,-7,4],{high:9});room=play('vault',{mode:'bed',loop:true,g:.06});
    const w={fix:true,x:-.15,z:-.72,g:1.16,wet:.08};
    await wait(.20);fx('bell2',{x:0,z:-5,y:8,g:.54,ref:7,wet:.35});await wait(.42);
    // Charlie demonstrably helped us out of the passages. Finn's warning
    // now has something real to contend with, not just an arbitrary choice.
    await say('h2',null,{gap:.39});
    if(store.get('epic.charlieSharedLoad',false)){
      // The player has independently held Charlie's load; his help was an
      // actual reciprocal action, stronger than either person's accusation.
      await say('n3f_hand_action',null,{gap:.18});
      await say('n3f_hand_reply',w,{gap:.48});
    }else await say('nf_hand_finn',null,{gap:.46});
    if(epicWardCoda)await epicWardCoda();
    // He lets go of the player's wrist to reach for the glasses.
    const table={fix:true,x:-.53,y:-.48,z:-.72,mode:'poi',wet:.071};
    fx('last_release',{...table,g:.50});await wait(.88);
    fx('last_glass',{...table,g:.79});await wait(.48);
    await say('nf_hand_thirst',w,{gap:.19});
    fx('last_water',{...table,g:.61});await wait(2.29);
    // Quiet whistle carries the remembered association without proving
    // whether Charlie offers rescue, control, or both.
    const whistle=play('captain_whistle',{fix:true,x:-.82,z:-.42,g:.23,ref:3,wet:.07,mode:'poi'});
    await wait(Math.min(whistle.dur,1.30));whistle.stop(.22);await wait(.17);
    await say('nf_hand_water',null,{gap:.06});await say('nf_hand_just',w,{gap:.24});
    await say('nf_hand_before',null,{gap:.38});
    fx('last_offer',{...table,x:.09,z:-.35,g:.84});await wait(.55);
    await say('h5',{...w,x:-.42,z:-.32},{gap:.44});
    // The glass is in front of you. Drink or leave it, nobody says which. Asking to hear him again, or keeping still, is not an answer.
    // Both labels are lines that are already recorded, so they can be read out.
    S.world={phase:'glass'};if(await choose('Have a little drink of water','Leave it in place')==='L'){fx('last_water',{...table,x:.05,y:-.2,z:-.3,g:.3});await wait(1.5);fx('last_glass',{...table,x:.09,z:-.35,g:.6});await wait(.7);}S.world=null;
    room.fade(.018,.38);room.stop(.40);await wait(.56);
  }else{
    await stand([.5,.1,5000,.03],[-16,16,-24,8],{high:6,surface:'grit',open:true});room=play('wind',{mode:'bed',loop:true,g:.12});
    // Finn's dispatched motor is now a real vehicle. The radio voice has
    // led us here, but the rider arrives separately at exactly this point.
    const quad=play('quad_idle',{loop:true,x:2,z:-8,g:.47,ref:4,wet:.06,mode:'poi'});
    const qStart=now();const drive=tick(()=>{const t=clamp((now()-qStart)/1.2,0,1);quad.x=2*(1-t);quad.z=-8+7.25*t;});
    // The same tin that was on him when he held the roof up. You hear it before he speaks, and it snaps shut when he has you.
    fx('tin_jostle0',{x:1.6,z:-6,g:.9,ref:5,mode:'poi',wet:.07});
    await wait(.30);await say('n2',{x:1,z:-2.4,g:1.4,wet:.07},{gap:.05});drive();await reached({fix:true,x:.2,z:-.8});
    quad.fix=true;quad.x=0;quad.y=-.8;quad.z=-.5;quad.fade(.26,.38);
    const f={fix:true,x:.1,z:-.95,g:1.23,wet:.05,inPerson:true};
    await say('n3',null,{gap:.03});
    // The transmission was genuinely detected in the Tower and the later
    // yard route suffered radio loss while Finn held the bypass. Let the
    // person beside us account for that action, without proving he's Finn.
    const exposed=store.get('epic.finnExposed',false)&&store.get('epic.finnYardHold',false);
    if(exposed)await say('n3f_run_radio',f,{gap:.18});
    // A single selective callback to the opening, before we know what the
    // tape contains. Finn is physically beside us now, not on the earpiece.
    // When the transmitter risk was chosen, that specific consequence is
    // already the dramatic callback. Otherwise recall Shaun once. No score
    // tally or inventory speech in the middle of the escape.
    if(!exposed){
      if(S.saved===true)await say('nf_run_shaun_yes',f,{gap:.18});
      else await say('nf_run_shaun_no',null,{gap:.34});
    }
    await say('n4',f,{gap:.19});
    // The evidence is played for us, not announced by a narrator. A familiar
    // tape click and hiss, conspicuous absence of testimony, then the answer.
    await blankSide(quad);
    await say('n5',null,{gap:.68});await say('n6',f,{gap:.21});
    // Let the listener decide whether to take his suggestion. Either
    // side is blank. The player can hear the latch and a second wind.
    S.world={phase:'cassette-back'};
    if(await listenHere('Turn tape over',3.1)){
      const at={fix:true,x:-.08,z:-.42,y:-.35,ref:3,wet:.028,mode:'poi'};
      fx('last_case',{...at,g:.58});await wait(.66);
      fx('last_play',{...at,g:.77});await wait(.68);
      const reverse=play('last_spool',{...at,loop:true,rate:.965,g:.72});
      const blank=play('tapehiss',{...at,loop:true,g:.57});
      await wait(1.65);reverse.stop(.075);blank.stop(.08);
      fx('last_stop',{...at,g:.63});await wait(.67);
    }
    S.world=null;
    if(epicWardCoda)await epicWardCoda(f);
    // The original tape is still blank. Other independent records are not
    // magically erased by that reveal; reward the actual work without solving
    // the mystery of Finn's lie or inventing an alternate ending.
    const evidence=[['registerRubbing','nr_proof_rub'],['wardWitness','nr_proof_witness'],
      ['capsuleDecoded','nr_proof_log'],['registerDuplicate','nr_proof_appeal']]
      .find(([key])=>store.get('epic.'+key,false)===true);
    if(evidence)await say(evidence[1],null,{gap:.25});
    else await say('nf_run_finn',f,{gap:.25});
    quad.fade(.10,.44);await wait(.34);
    fx('radio_open',{fix:true,x:.42,z:-.12,mode:'poi',wet:.02,g:.41});await wait(.27);
    await say('n7',{fix:true,x:.42,z:-.12,g:1.12,wet:.02},{gap:.62});
    quad.stop(.37);room.stop(.39);await wait(.61);
    // The water association recurs where there is no visible explanation.
    // This is a memory/invitation, not proof of a real drink or a third ending.
    fx('last_glass',{fix:true,x:.2,z:.55,g:.54,wet:.11,mode:'poi'});await wait(.43);
    const stream=fx('last_water',{fix:true,x:.20,z:.55,g:.26,wet:.13,mode:'poi'});
    await wait(1.34);stream.stop(.43);await wait(.21);
  }
  // The episode's familiar Mother sting remains untouched and unresolved.
  await say('z1',{fix:true,x:.12,z:.55,g:1.42,wet:.07},{skip:false,gap:.64});
  const endings=store.get('ends',[]),ending=hand?'hand':'run';
  if(!endings.includes(ending))store.set('ends',[...endings,ending]);
  me_('heart',.20);await wait(.78);silence(.28);await wait(1.98);
  // Let the last room die away. Slater has the room to himself for
  // the title, then we hear the bar and his cabinet again.
  await stand([.7,.2,4200,.015],[-7,7,-7,3],{high:3.4,surface:'wood'});
  play('mbox',{x:-2,z:-3,g:.60,mode:'poi',wet:.6});
  const a={fix:true,x:-1.1,z:-.9},b={fix:true,x:1.1,z:-.9};
  await wait(.84);await say('c1',a,{gap:.35});
  play('bar',{mode:'bed',loop:true,g:0}).fade(.17,2.3);
  play('mdark',{mode:'music',loop:true,g:0}).fade(.19,2.6);
  play('cab',{x:6,z:-5,loop:true,g:.12});
  await threeBells();
  await say('c2',b,{gap:.6});await say('c5',a,{gap:.72});   // Who made the sounds and voices is in the full credits
  if(bellsFound().length===5){for(let n=0;n<2;n++){await tune(TUNE,{fix:true,x:n?.6:-.6,z:-1.2},.62);await wait(.5);}await wait(.8);}await say('c6',null,{gap:.18});
  if(store.get('tapes',[]).length===3){silence(.6);await wait(.7);await say('x0',null,{gap:.28});await tape(4);}
  silence(1);await wait(1);
}});


// ------------------------------------------------------------------ Epic chapter registry
// Baseline indices 0-10 stay stable for the original scene interactions;
// the expanded episode uses a separately ordered route and separate pb3 saves.
const EPIC_ORDER=[]; const epicByAnchor=new Map();let epicFinalEscape=null,epicFinalEscapeNeed=null,epicWardCoda=null,epicWardCodaNeed=null;
// Everything a listening guard is made of, for a chapter's list of sounds.
const LISTENER=['bolt_toss','lw_throw','warden_turn','warden_keys0','warden_keys1','warden_keys2','pipe_close','catch_breath','grab','slap0','slap1','slap2','bump','ep_hatch',...BOOTS,...V('nr_cover_stone','nr_dome_finn','nr_ward_soft','nr_watch_listen','nr_watch_there','nr_watch_reset','hl','hr','hf','hb','da_near')];
const epicAPI={arrive,into,prep,spot,around,stand,threeDoors,DOORWAYS,walkTo,easeDoor,HINGES,LISTENER,PB,SC,S,quietGround,quietCrossing,manner,mannerClips,reached,callingFrom,later,listenHere,releaseLatch,proximityHint,store,mode,held,take,registerMode,clearInput,say,bark,caption,uncap,play,fx,footstep,strides,me_,put,tick,wait,until,rel,acousticMap,navigateMap,routeCue,choose,chosen,clamp,rnd,pick,soft,pace,BOOTS,V,arena,FIGHTFX,combatSay,setConfirmGoal,confirmArrival};
for(const make of PB.epicParts||[]){const part=make(epicAPI);for(const ch of part.chapters||[]){if(!(ch.after>=0&&ch.after<=9)||typeof ch.go!=='function')throw Error('Invalid epic chapter '+ch.id);const id=SC.length;SC.push(ch);const list=epicByAnchor.get(ch.after)||[];list.push(id);epicByAnchor.set(ch.after,list);}
  if(part.opening)SC[0]=part.opening;
  if(part.finalEscape){epicFinalEscape=part.finalEscape;epicFinalEscapeNeed=part.finalEscapeNeed;}if(part.wardCoda){epicWardCoda=part.wardCoda;epicWardCodaNeed=part.wardCodaNeed;}}
if(epicFinalEscapeNeed||epicWardCodaNeed){const original=SC[10].need;SC[10].need=()=>[...original(),...(epicFinalEscapeNeed?.()||[]),...(epicWardCodaNeed?.()||[])];}
/* The story in playing order. Left out, with their code and sounds kept so they can
   come back by adding them here: 'The ride' (1) and 'The Listening Chapel' (epb-chapel),
   whose lessons are now the opening. MOVED says where a game saved in one carries on. */
const byId=id=>typeof id==='number'?id:SC.findIndex(v=>v.id===id);
EPIC_ORDER.push(...[0,'epE-yard','epA-flood','epE-water','epA-rail',2,3,'epA-listen',4,'epb-register',5,'epb-works',6,'epE-tank','epD-ward',7,'pressure-tunnels','broken-signal-tower',8,9,10].map(byId));
if(EPIC_ORDER.includes(-1))throw Error('A chapter in the running order does not exist');
PB.epicMoved={1:byId('epA-flood'),[byId('epb-chapel')]:byId('epE-tank')};
const extraFoley={1:['ns_wind_shear'],2:['ns_relay_chatter'],5:['ns_pipe_drip'],15:['ns_pump_cavitation'],10:['ns_rope_tension']};
const surveySounds=['key_touch0','key_touch1','v_no_survey_hint','v_no_survey_empty','v_n5o_bearing_ahead','v_n5o_bearing_behind','v_n5o_bearing_left','v_n5o_bearing_right'];
for(const [i,sc] of SC.entries()){
  const prior=sc.need;
  const canSurvey=i>=11||[0,2,3,4,5,7].includes(i);
  sc.need=()=>['tick',...prior(),...(canSurvey?surveySounds:[]),...(extraFoley[i]||[])];
}
// Keep all takes for a material together. Match the real floor set and
// movement for each chapter, including side passages opened by past choices.
// A stationary puzzle has no reason to decode a full library of footwear.
const stroll=(...floors)=>floors.flatMap(s=>[s,s+'_turn']);
const allGaits=(...floors)=>[...stroll(...floors),...floors.map(s=>s+'_run')];
const chapterFeet={
  0:stroll('stone','wood','soft','wet'),1:['grit_run','grit','stone'],
  2:[...stroll('stone','wood','grit'),'metal'],
  3:stroll('stone','wood','metal','soft'),
  4:[...stroll('stone','wet'),'wood'],
  5:[...stroll('metal','stone'),...allGaits('grit','soft','wet','wrapped')],
  6:[],7:stroll('metal','wood','stone'),
  8:['stone','stone_run'],9:['stone','stone_run'],10:[...stroll('stone','metal','wood'),'wet','grit'],
  11:stroll('metal','wet'),12:[...stroll('stone','grit'),'metal'],
  13:[...stroll('stone','wood','soft'),'grit'],14:stroll('stone','wood','soft'),
  15:stroll('metal','wet'),16:stroll('stone','wood'),
  17:stroll('metal','stone','wet'),18:stroll('metal','wood','stone'),
  19:[...stroll('metal','stone','soft','wood'),'stone_run'],
  'epE-yard':stroll('stone','metal','wood','grit'),'epE-water':stroll('grit','wood'),'epE-tank':stroll('metal','wet')
};
for(const [key,stems] of Object.entries(chapterFeet)){
  const i=/^\d/.test(key)?+key:byId(key);
  const floors=[...new Set(stems.flatMap(s=>[s,s.replace(/_.*/,'')+'_turn']))];   // wherever you can walk you can turn
  const names=floors.flatMap(s=>STEP_SETS['st_'+s]);
  if(stems.includes('wet'))names.push(...soleSounds);
  if(stems.length)names.push('heart','cloth');
  const prior=SC[i].need;
  SC[i].need=()=>[...new Set([...prior(),...names])];
}
for(const i of [3,7]){const prior=SC[i].need;SC[i].need=()=>[...new Set([...prior(),...HINGES,...BOOTS,'ep_bell_air',...(i===3?['ep_waterpump']:[]),'ward_clock','pipe_close'])];}
for(const i of [14,19]){const prior=SC[i].need;SC[i].need=()=>[...new Set([...prior(),...LISTENER,'ep_factory','chime0'])];}
{const prior=SC[6].need;SC[6].need=()=>[...new Set([...prior(),'warden_keys0','warden_keys1','warden_keys2'])];}
// What each round-walker is known by (MANNERS). One whistler to a chapter, and never the same one twice.
for(const [i,names] of Object.entries({3:['whistle_f'],4:['whistle_h','mutter_b','hum_a','radio_b','hum_b'],6:['hum_a','hum_b'],7:['captain','mutter_b','hum_b'],10:['radio_a','mutter_a','hum_a'],11:['mutter_a','hum_a','radio_a'],12:['hum_a'],13:['radio_b','mutter_b','hum_b'],14:['mutter_a','hum_a'],17:['mutter_b','hum_b','radio_b'],18:['hum_b','radio_b'],19:['hum_a']})){const prior=SC[i].need;SC[i].need=()=>[...new Set([...prior(),...mannerClips(...names)])];}
// Listen, the player's own breath and heart, and walking into something can happen in any chapter.
const ANYWHERE=['mbox','zin','zout','bump','cloth','catch_breath','heart'];
PB.chapterSounds=i=>[...new Set([...SC[i].need(),...ANYWHERE])];
PB.epicOrder=EPIC_ORDER;PB.epicChapters=SC.slice(11).map((v,i)=>({scene:i+11,id:v.id,name:v.name,after:v.after}));
/* What each place sounds like when nobody speaks. [its own running sound or null, level, speed, how much of
   the chapter's shared background is left]. Walking through a doorway has to be obvious with your eyes
   shut and the words ignored, so no two places next to each other share an air. tests/places.py checks it.
   The Lantern House (4) and the crypt (5) only have the one under GROUND. */
const AIR={
  0:{'Buried schoolroom':['lw_vault',.045,1,.7],'Low schoolroom':['draft',.072,.8,.5],'Tiled washroom':['chapel_drops',.225,1.25,.3],'Stone stairwell':['wind',.068,.75,.3],
    'Music room':['ep_rope',.054,.8,.3],'Long classroom':['ward_clock',.099,.8,.3],'Cloakroom':[null,0,1,.08],'Swimming bath':['ep_flood_amb',.117,1.3,.4],'Linen store':[null,0,1,.05],
    'Assembly hall':['nave',.059,.8,.3],'Listening booth':['tapehiss',.045,1,.1],'School corridor':['draft',.09,1.2,.4],'Punishment room':[null,0,1,.05]},
  20:{'Fallen pump hall':['lw_crypt',.14,.9,1],'Boiler house':['pipe_steam',.10,.55,.5],'Fallen passage':[null,0,1,.25],'Site office':['lw_vault',.05,1.4,.35],'Way out':['draft',.2,.9,.5],'Yard':['wind',.2,1.1,1]},
  11:{'Narrow sluice walkway':['cistern_run',.2,.9,.45],'Low service bay':['yard_lift',.15,.7,.15],'Overflow inspection passage':['draft',.3,.7,.08],'Pump floor':['air_turbine',.34,.8,.2]},
  12:{'Open station island':['ep_rail_amb',.42,.9,.25],'Covered ticket bay':['lw_vault',.10,1.3,.2],'Covered maintenance spur':['ep_rope',.13,.8,.25],'Open platform':['tower_air',.2,.8,.7]},
  2:{'Covered passage':['draft',.22,.8,.25],'Cart workshop':['lw_cart',.24,.9,.08],'Courtyard':['wind',.17,.9,.45],'Forgotten archive':['lw_vault',.12,1,.1],
    'Disused listening post':['ep_comms_static',.07,.8,.15],'Workers’ memorial':[null,0,1,.35],'Covered works passage':['cistern_run',.13,.8,.2]},
  3:{'Arcade entrance':['lw_market',.10,1,.35],'Receiver alcove':['ep_comms_static',.07,1,.2],'Machine workshop':['toolbox',.16,1,.3]},
  13:{'The pass desk':['radio_hiss',.42,1,.6],'The waiting bench':['radio_hiss',.3,1,.15],'Lined receiver recess':['radio_hiss',.55,1,.2],'A quiet listening booth':['radio_hiss',.35,1.12,.5],'':['radio_hiss',.4,1,.7]},
  14:{'The rotunda':['nave',.12,1.15,.2],'Dry registry':['last_spool',.12,1,.6],'Ledger stacks':['wind',.14,1.3,.12],'Dispatch annex':['ep_factory',.10,1.2,.4],'Staff passage':['draft',.2,1,.2],'Registry corridors':['ward_clock',.10,.6,1]},
  15:{'Service grate':['lw_market',.12,1,.4],'Maintenance bypass':['ep_rope',.14,1,.2],'Drain cistern':['cistern_run',.22,.8,.5],'Submerged intake':['ep_flood_amb',.28,.6,.5],'Pump galleries':['ep_waterpump',.46,.8,.45],'Iron catwalk':['wind',.42,1.1,.3]},
  5:{'Foot of the stairs':['draft',.16,.7,1],'Bone store':[null,0,1,.3],'Long ossuary':['lw_crypt',.26,.9,1]},
  22:{'The tank':['lw_crypt',.06,.5,1]},
  19:{'Padded hall':[null,0,1,.03],'Admitting room':['ward_clock',.46,1,.08],'Paper archive':['last_spool',.08,1.1,.3],'Service room':['ep_flood_amb',.16,.8,.5],'Examination hall':['wind',.12,.7,.4],'Records station':['ep_comms_static',.05,.9,.4]},
  7:{'Entrance passage':['draft',.2,.8,.5],'Stone archive':['last_spool',.10,.8,.25],'Safe chamber':[null,0,1,.4],'Records alcove':['last_spool',.10,1,.2],'Maintenance room':['toolbox',.12,.9,.25],'Service calibration bay':['ns6_radio_carrier',.05,1,.2],'Shelves':['last_spool',.12,.8,.2],'Service passage':['pipe_steam',.09,.7,.4]},
  10:{'':['draft',.14,1,.5],'The vault':['lw_vault',.14,1,.6],'Records corridor':['last_spool',.10,.9,.3],'Bell stair':['tower_air',.24,.9,.4],'Under the frame':['ep_rope',.18,.7,.3],'Water stair':['cistern_run',.18,.8,.5]}
};
for(const [i,places] of Object.entries(AIR)){const prior=SC[i].need,names=Object.values(places).map(p=>p[0]).filter(Boolean);SC[i].need=()=>[...new Set([...prior(),...names])];}
/* Lines the sound report could not make out over what is going on around them. */
for(const id of ['nr_door_private','nr_price_help','nr_les_two','nr_les_four','nr_les_finn','nr_yard_call','nr_slater_match','nr_slater_estimate','nr_slater_sharp','dr_crypt_gate','nr_flood_blood','dc_tower_testimony','nm_church_exit','l3','epc_b16','nu_c_mother','nc_w_door','epd03','seal_mark','n3c_tower_flag','nb_r05','nb_r09','da_f_chart1','nr_flood_stuck','nr_les_finn','dc_tower_testimony','nr_slater_nobody','nb_r06','nb_w09','nr_shaft_hatch','d1','nc_w_keep','nf_cap_tune','nf_learn_done','nu_v_enter','nu_k_entry','nu_c_husk_pro','nr_hand_back','epc_t11','av_epc_t11_1','av_epc_t11_2','epc_t19','l4','m1','e2','epc_h2','nf_hand_water','nc_w_false_one'])PB.voiceTrim[id]=Math.min(2,(PB.voiceTrim[id]??1)*1.4);
for(const id of ['da_near','nr_cover_train','nb_c_tap','nb_w10','nu_c_run','nr_shaft_echo','nr_shaft_hatch','epc_b27','nb_r05','nr_yard_guard','nb_r09','epc_t19'])PB.voiceTrim[id]=Math.min(2,(PB.voiceTrim[id]??1)*1.25);
/* He is shouting across a yard, not talking, and a shout is far louder than talk. */
for(const id of ['fn_beam','fn_water','fn_call1','fn_call2','fn_call3','fn_off'])PB.voiceTrim[id]=1.5;
for(const [id,k] of Object.entries({da_f_chart1:1.59,sy_nb_w03:1.59,nf_charlie_leave:1.3,nr_works_cost:1.3,nb_w09:1.3,epbw23:1.25,x3:1.35,nr_slater_shaun:1.2,nm_arcade_arrival:1.4,nr_flood_blood:1.2,fi_nm_church_threshold:1.7,nr_owl_question:1.3,nr_door_password:1.2,epc_t11:1.4,epc_t12:1.4,nu_c_mother:.8,nu_c_husk_mum:.8,nu_c_tradeoff:.8,nu_c_choose:.8,nr_slater_nobody:1.4,nr_stall_lost:1.4,n4f_cap_mix:1.4,nr_stall_brother:1.7,nr_hand_back:1.3,nf_hand_scrape:1.3,nf_hand_ask:1.7,nf_charlie_stair:2.2,epc_h13:2.4,nr_flood_stuck:2.4,e2:1.5,nf_hand_rail:2.1,nf_hand_load:1.6,epc_h9:2.4,epc_h14:1.6,e4:1.8,epc_h17:1.3,n3f_hand_action:1.6,n3f_hand_reply:1.2,nf_hand_thirst:1.6,nf_hand_just:1.35,nf_hand_before:1.4,c2:1.25,nr_credit_full:1.2,c6:1.25}))PB.voiceTrim[id]=Math.min(2,(PB.voiceTrim[id]??1)*k);
/* People raise their voices where it is loud, without thinking (the Lombard effect). Here by 1 to 3 dB. Only
   whoever is really there: a tape or a voice on the radio was spoken somewhere else. By chapter. */
const RAISED={3:1.5,10:1.25,11:1.25,12:1.15,15:1.35,17:1.15};
PB.raised=v=>v.voiceRole==='tape'||v.voiceRole==='ear'||v.radio||v.voiceLane==='ambient'?1:RAISED[S.scene]??1;
/* One steady sound under each part of the story, made by pass10/airs.py and used nowhere else. It never stops, so a few
   seconds of any chapter say which one it is. [sound, level]; the rooms above change what is laid over it. */
// Nothing is turned down while somebody speaks, so each stands some way under somebody a step or two away: about 9 to
// 16 dB in an empty building, less by machinery and water. Real empty ones are quieter still (handover/levels.md).
const GROUND={0:['school',.23],2:['street',.36],5:['tombs',1],20:['rubble',.32],11:['sluice',.52],21:['night',.65],12:['rail',.42],3:['arcade',.38],13:['radio',.48],4:['organ',.21],14:['clerks',.4],15:['turbine',.5],
  6:['gears',.35],22:['groan',.58],19:['breath',.7],7:['locks',.72],17:['howl',.55],18:['wires',.66],8:['rain',.34],10:['alarm',.95],9:['fan',.32]},SHARED=.55;
/* How far the steady sounds of a chapter are from where they were first set, in dB, so that empty places are as quiet as real
   ones and machinery nearer to as loud (handover/levels.md): [its own running sound, everything laid over it]. */
const LIFE={0:[-7,-16],2:[-1,-2],3:[6,3],4:[-11,-16],5:[-18,-18],6:[-12,-14],7:[-15,-16],8:[-7,-9],10:[0,-14],11:[-7,-7],12:[-4,-8],13:[4,-3],14:[-14,-16],15:[-2,-5],17:[4,-6],18:[0,-2],19:[-11,-14],20:[-11,-14],21:[-4,-6],22:[-15,-18]},
  /* and in the rooms where a machine runs, or water falls: what is laid over */
  WORKING={'Pump floor':22,'Pump galleries':26,'Narrow sluice walkway':-3,'Drain cistern':6,'Submerged intake':8},dB=v=>10**(v/20),
  /* the same for what stands somewhere in such a place and only fills it. One marked as a must (often it is also how you find your way) goes half as far, in dB */
  FILLS=new Set(['tapehiss','nave','lw_church','lw_vault','lw_crypt','lw_market','lw_drip','draft','wind','tower_air','ep_wind_tower','vault','ep_comms_static','radio_hiss','ep_flood_amb','ns5_water_steady','ep_clockwork','cylinder_spin','ep_factory','pipe_steam','ns4_train_roll','ep_rail_amb','ns6_radio_carrier','ep_rope']),STILL=new Set([0,4,5,6,7,8,12,13,14,17,19,20,21,22]);
/* Where wardens patrol the Lantern House the organ drops to four tenths. Louder, it hid their footsteps. */
/* Where the chapter's own sound is shut out, or nearly. Everywhere else it carries on. */
const HUSH={'Three doors':.08,'Entrance gallery':.46,'Great nave':.46,'Side chapel':.46,'Stair gallery':.46,'Dry service conduit':.08,'Padded hall':.1,'Punishment room':.12,'Linen store':.15,'Cloakroom':.25,'Listening booth':.3,'Safe chamber':.75,'Lined receiver recess':.4,'Dry registry':.7,
  /* and where running feet and water would bury it */ 'Narrow passage':.9,'Flooded chamber':.9,'Ventilation passage':.9,'Exit passage':.9};
for(const [i,[n]] of Object.entries(GROUND)){const prior=SC[i].need;SC[i].need=()=>[...new Set([...prior(),'air_'+n])];}
/* The steady sound of a place fills out as you come up to a wall, and more in a corner, so a wall can be heard before you touch
   it and a gap in it stays thin. In life this is only the bass (Waterhouse 1955). Here it reaches up to the middle of each
   sound, whatever its pitch, so that every place has it. Hz, where half of what you hear lies below. */
const MIDDLE={school:1481,rubble:2400,sluice:863,night:2400,rail:2400,arcade:776,radio:1514,organ:1147,clerks:959,turbine:604,breath:2277,locks:2067,howl:416,wires:703,rain:2400,alarm:391,gears:614,groan:391,tombs:701,fan:351,street:2349},SWELL=5.1,ARM=1.2;
function wallsNear(){
  const m=PB.map;if(S.mode!=='walk'||!m?.clear||!m.clear(me.x,me.z)||m.zone?.(me.x,me.z)?.open)return [ARM,ARM];
  const reach=(dx,dz)=>{let d=0;while(d<ARM&&m.clear(me.x+dx*(d+.1),me.z+dz*(d+.1)))d+=.1;return d;};
  return [Math.min(reach(1,0),reach(-1,0)),Math.min(reach(0,1),reach(0,-1))];
}
/* Something that happens now and then in one part of the story and nowhere else, off beyond the walls, so that a place is known
   by more than its hum. [sounds, seconds between, how far off, level, height, speed]. Never while somebody listens for you,
   while anybody speaks, or while you hold Listen. */
const PASSING={0:[['lw_creak'],[4,8],9,.5,3,.7],5:[['drip0','drip1'],[1.4,4],8,.5,0,.8],3:[['tray_token','cabinet_load'],[1.5,4],9,.6,0,.9],12:[['chain'],[3,7],16,.5,4,1.2],20:[['tower_scrape0','tower_scrape1'],[5,9],12,.5,2,.7],10:[['siren'],[3,6],30,.55,5,.86],11:[['ep_valve_clunk'],[8,14],17,.85,-2,.72],13:[['radio_open','talk_button0','radio_cut'],[7,13],9,.55,0,.94],17:[['worker_knock0','worker_knock1'],[4,9],13,.6,1,1.5],19:[['ward_gate'],[7,12],19,.95,0,.8]};
for(const [i,[names]] of Object.entries(PASSING)){const prior=SC[i].need;SC[i].need=()=>[...new Set([...prior(),...names])];}
function passingOf(i){
  const p=PASSING[i];if(!p)return;const [names,gap,far,g,y,rate]=p,side=Math.random()*6.28;let due=now()+rnd(3,6),last=null,low=false;
  tick((dt,t)=>{
    // a long one makes way for anybody who speaks, and comes back after
    const said=activeSpeech().some(v=>v.voiceLane==='script'||v.voiceLane==='hint');
    if(last&&!last.dead&&said!==low){low=said;last.fade(g*(low?1-.7*PB.giving():1),low?.15:.8);}
    if(said){due=Math.max(due,t+.8);return;}
    if(t<due||S.between||S.mode!=='walk'||S.world?.quiet||PB.focus>.12||PB.zoomOn)return;
    due=t+rnd(...gap)+(i===10?6:0);low=false;const a=side+rnd(-.5,.5);last=fx(pick(names),{x:me.x+Math.sin(a)*far,z:me.z-Math.cos(a)*far,y,g,ref:6,wet:.5,mode:'poi',skipMap:true,rate:rate*rnd(.95,1.05)});S.passed=t+Math.min(3,last.dur||0);
    if(i===10){const s=last;wait(6).then(()=>{if(!s.dead&&!s.stopping)s.stop(2);}).catch(()=>{});}   // one turn of it, and it winds down
  });
}
function airOf(i){
  const table=AIR[i]||{},ground=GROUND[i];if(!AIR[i]&&!ground)return;const [deep,over]=(LIFE[i]||[0,0]).map(dB);let key=null,own=null,left=(ground?SHARED:1)*over,base=null,hush=1,level=-1,next=0,out=false,listening=false,talk=0,felt=0,ended=0;const drift=rnd(0,90);
  tick(()=>{
    if(base?.wall&&now()>felt){felt=now()+.1;const near=wallsNear(),t=PB.ctx.currentTime;S.walls=near;base.wall.forEach((f,k)=>{const d=near[k];f.frequency.setTargetAtTime(clamp(.25*MIDDLE[ground[0]]/(d+.25),30,2400),t,.08);f.gain.setTargetAtTime(d<ARM-.01?SWELL*(S.world?.quiet?.6:1):0,t,.12);});}
    const place=(PB.map&&S.place)||S.area||S.world?.area||'';
    if(place!==key){key=place;const a=table[place];own?.stop(.7);own=null;left=(a?a[3]:1)*(ground?SHARED:1)*over;hush=HUSH[place]??(i===10&&(!place||place==='The vault'||place==='Under the frame')?.5:1);level=-1;}   // the alarm is out in the passages, and the vault has walls and a door
    // Where someone is listening for you, he is what you need to hear.
    // It holds steady, then sinks for a few seconds every twenty or so, never quite on time, and the room itself can be heard.
    // It also makes way for Listen and for speech. Swelling all the time instead made places much harder to tell apart.
    if(ground&&(level<0||now()>next||!!PB.zoomOn!==listening||Math.abs(PB.focus-talk)>.2)){next=now()+.7;const speech=Math.abs(PB.focus-talk)>.2;talk=PB.focus;listening=!!PB.zoomOn;const t=now()+drift,swell=1-.78*clamp((Math.sin(t*.29+.9*Math.sin(t*.071))-.72)*5,0,1);
      level=ground[1]*deep*hush*swell*(S.world?.quiet?.72:1)*(listening?.4:1)*(1-.65*PB.give);base?.fade(level,speech?.25:listening?.5:.9);}
    const a=table[key];
    if(own&&!!S.world?.pumpOut!==out){out=!out;own.fade(own.full*(out?.12:1),.5);}
    // As a chapter ends everything is let go. Its steady sound must not start up again for the last second.
    if(base&&(base.dead||base.stopping)&&S.mode==='none'){ended||=now();if(now()-ended<2)return;}else ended=0;
    if(ground&&S.air!==false&&(!base||base.dead||base.stopping)&&PB.srcs.size)base=Object.assign(play('air_'+ground[0],{mode:'bed',loop:true,g:Math.max(0,level),wet:.12}),{air:true});
    if(a?.[0]&&(!own||own.dead||own.stopping)&&PB.srcs.size)own=Object.assign(play(a[0],{mode:'bed',loop:true,g:a[1]*(ground?.75:1)*(WORKING[place]!=null?dB(WORKING[place]):over),rate:a[2],wet:.3}),{air:true}),own.full=own.g,out=false;
    if(STILL.has(i))for(const s of PB.srcs)if(s.loop&&!s.air&&!s.voiceRole&&!s.guide&&FILLS.has(s.n)&&!(s.mode==='bed'||s.mode==='world'&&s.priority!=='critical'))s.placeGain=s.priority==='critical'?Math.sqrt(over):over;
    for(const s of PB.srcs)if(s.loop&&!s.air&&!s.voiceRole&&(s.mode==='bed'||s.mode==='world')&&s.priority!=='critical'&&(s.placeGain??1)!==left){s.placeGain=left;if(!s.pan)s.fade(s.g,.7);}
  });
}
/* Five bells from the school are scattered through the city, each in a corner no direction leads to.
   Each rings the next note of the tune from the first lesson. Stand by it and it joins the ones you
   have. Nobody mentions them. With three the Captain falters, with five you hear the whole song at the end. */
const TUNE=[0,1,2,1,0],BELLS={2:{x:24.6,z:-10.2},3:{x:12.2,z:-10.2},15:{x:41*.72,z:0},19:{x:25,z:-68.6},7:{x:-10,z:-1}};
PB.bells=BELLS;
const bellsFound=()=>store.get('epic.notes',[]);
for(const i of [...Object.keys(BELLS),9,10]){const prior=SC[i].need;SC[i].need=()=>[...new Set([...prior(),'chime0','chime1','chime2','key_touch0','key_bar0'])];}
async function tune(notes,at={fix:true,x:0,z:-1.1},step=.42){for(const n of notes){const c=play('chime'+n,{mode:'poi',ref:4,wet:.4,g:.85,invariant:true,skipMap:true,...at});await wait(step);c.stop(.5);}}
function bellOf(i){
  const at=BELLS[i];if(!at)return;let next=now()+7,near=0,got=bellsFound().includes(i);
  tick((dt,t)=>{
    if(got||S.mode!=='walk'||!PB.map||!PB.map.clear(at.x,at.z))return;
    const d=rel(at.x,at.z).d,open=PB.map.sight(me,at);
    if(t>next&&PB.focus<.2&&d<26){next=t+5.8;const p=open?at:PB.map.route(at);
      play('chime'+TUNE[bellsFound().length%5],{x:p.x,z:p.z,mode:'poi',ref:3.6,g:open?.8:.42,wet:.35,skipMap:true,invariant:true}).hidden=true;}   // Streamer mode doesn't show where it is
    near=d<1.7&&open?near+dt:0;
    if(near>.35){
      got=true;const list=[...bellsFound(),i];store.set('epic.notes',list);
      const found=store.get('discoveries',[]);if(!found.some(x=>x.id==='school-bell-'+i))store.set('discoveries',[...found,{id:'school-bell-'+i,title:'A bell from the school',line:'nr_les_song'}]);
      fx('key_touch0',{x:at.x,z:at.z,g:.8});wait(.3).then(()=>tune(TUNE.slice(0,list.length))).then(()=>{if(list.length===5)me_('key_bar0',.6);},()=>{});
    }
  });
}
// ------------------------------------------------------------------ running order
let generation = 0, busyStart = false, interruption = 0;
let lastFocus = null;
const levelKeys = ['master','ambience','music','footsteps','guide','clarity','bearing'];
const levels = Object.fromEntries(levelKeys.map(k => [k, store.get(k, k==='master'?.8:(k==='clarity'||k==='bearing')?0:1)]));
PB.setLevels(levels);
async function run(from,practice=false,action='advance') {
  const g=++generation;
  const replay=action==='replay'||(action==='restart'&&S.replay);
  PB.cancel(PB.isFrozen());PB.caseNotes?.clearRecent();
  S.finished=false;S.falls=0;S.scene=from;S.practice=practice;S.replay=replay;S.hand=null;
  if(from===0){surveyHintAt=-999;store.set('coached',[]);}
  S.replayTune=null;$('resume').disabled=false;$('error').hidden=true;$('error').textContent='';
  $('output-panel').hidden=false;
  S.t0=performance.now();$('home').hidden=true;$('game').hidden=false;
  pause(false);$('game').focus();document.body.classList.add('dark');
  try {
    const order=practice?[8]:EPIC_ORDER.slice(EPIC_ORDER.indexOf(from));
    for(let seq=0;seq<order.length;seq++){
      if(g!==generation)return;
      const i=S.scene=order[seq];S.between=false;
      S.aid=S.side=S.sideNav=S.nav=S.replayTune=S.replayAction=S.goal=S.goalCall=S.area=S.world=S.choiceKind=S.surveyLandmarks=null;
      surveyActive=false;surveyRevision++;surveyCursor=0;surveyLast=-99;surveyFacing=surveyOrigin=null;
      PB.map=null;
      const step=seq?(replay?'replay-next':'advance'):practice?'practice':action;
      Object.assign(S,store.enter(i,step));
      me.x=me.z=me.h=0;waterOnSole.clear();PB.tone(20000,.05);
      mode('none');caption('');PB.musicVol(.5,.1);PB.duck(1,.1);PB.zoomOn=false;PB.zoom=0;
      const names=PB.chapterSounds(i);
      const slow=setTimeout(()=>{if(g===generation)$('cap').textContent='Loading '+SC[i].name.toLowerCase();},500);
      try{await need(names);}finally{clearTimeout(slow);}
      if(g!==generation)return;
      if(PB.isFrozen())await until(()=>true);
      const next=order[seq+1];
      if(next!==undefined)PB.fetchAll(PB.chapterSounds(next)).catch(()=>{});
      caption('');S.place='';pending=null;airOf(i);passingOf(i);bellOf(i);arrived=now();await SC[i].go();
      if(g!==generation)return;
      ticks.clear();silence(.3);await wait(.35);
    }
    S.finished=true;home();
  }catch(e){
    if(e instanceof PB.Stop||g!==generation)return;
    console.error(e);$('error').textContent='A sound did not load. Choose Restart this scene.';
    $('error').hidden=false;$('resume').disabled=true;$('output-panel').hidden=true;pause(true);
  }
}
// Some phone browsers dim or lock during long stretches without a tap.
// Losing a wake lock never changes transport or grants permission to resume.
const screenAwake=(()=>{
  if(location.protocol==='pitchblack:'||typeof navigator.wakeLock?.request!=='function')return ()=>{};
  const controls=[...document.querySelectorAll('[data-awake]')],status=$('awake-status');
  let enabled=store.get('awake',false)===true,revision=0,lock=null;
  function unavailable(){
    status.hidden=false;
    status.textContent='Your device let the screen sleep. Resume will try again.';
  }
  function release(held){
    if(held&&!held.released)held.release().catch(()=>{});
  }
  for(const b of controls){
    b.parentElement.hidden=false;b.checked=enabled;
    b.onchange=()=>{
      enabled=b.checked;store.set('awake',enabled);status.hidden=true;
      for(const other of controls)other.checked=enabled;
    };
  }
  return playing=>{
    const request=++revision;
    if(!playing||!enabled||document.hidden){
      const previous=lock;lock=null;release(previous);return;
    }
    if(lock&&!lock.released)return;
    (async()=>{
      try{
        const held=await navigator.wakeLock.request('screen');
        if(request!==revision||document.hidden){release(held);return;}
        if(held.released){unavailable();return;}
        lock=held;status.hidden=true;
        held.addEventListener('release',()=>{
          if(lock===held){lock=null;unavailable();}
        },{once:true});
      }catch{if(request===revision)unavailable();}
    })();
  };
})();
function pause(on) {
  if(!on&&!$('error').hidden)return;
  stopOutputCheck();
  if(!on)PB.caseNotes?.stop();
  const was = $('game').classList.contains('paused'); clearInput();
  if (on && !was) lastFocus = document.activeElement;
  $('game').classList.toggle('paused', on); $('menu').hidden = !on; $('top').inert = on; $('pad').inert = on;
  if (!on) $('stall').hidden = true;
  if(on){
    audioAction++;
    $('unmute').pause();
    PB.freezeGame();
  }else PB.thawGame();
  screenAwake(!on);
  $('cap').inert=on;
  if(on){
    if(!was){
      $('menu').scrollTop=0;
      for(const panel of $('menu').querySelectorAll('details'))panel.open=false;
      const num=EPIC_ORDER.indexOf(S.scene)+1;
      $('pause-number').textContent=S.practice?'Practice':(S.replay?'Replay · Chapter ':'Chapter ')+num+' of '+EPIC_ORDER.length;
      $('pause-chapter').textContent=SC[S.scene]?.name||'Episode Two';
      $('pause-area').textContent=S.area||'';
      PB.caseNotes?.render(S.aid);
    }
    ($('error').hidden?$('resume'):$('again')).focus();
  }
  else if(was){if(lastFocus?.isConnected&&lastFocus!==$('pause')&&$('game').contains(lastFocus))lastFocus.focus({preventScroll:true});else $('game').focus({preventScroll:true});}
  if(on!==was)PB.input.onPause?.(on);
}
function home() {
  screenAwake(false);
  audioAction++;stopOutputCheck();PB.caseNotes?.stop();generation++;PB.cancel(true);PB.map=null;
  $('unmute').pause();clearInput();
  const returning=S.replay||S.practice;
  store.leave(S.finished&&!returning);
  if(returning){S.saved=store.get('saved',true);S.freed=store.get('freed',null);}
  S.scene=-1;S.practice=false;S.replay=false;S.replayTune=null;
  $('home').hidden=false;$('game').hidden=true;document.body.classList.remove('dark');
  const at=store.at(),ends=store.get('ends',[]);
  // Chapter zero starts at Play itself. A second identical action there
  // gives no new destination, even when the opening has been visited.
  $('cont').hidden=!at;
  if(at)$('cont').textContent='Continue · '+SC[at].name;
  $('begin').textContent=at?'Start over':ends.length?'Play again':'Play';
  if(at)$('begin').setAttribute('aria-haspopup','dialog');else $('begin').removeAttribute('aria-haspopup');
  const visited=store.get('visited',[]),chapters=EPIC_ORDER.filter(i=>visited.includes(i));
  $('scenes').hidden=!chapters.length;
  $('list').replaceChildren(...chapters.map(i=>{
    const b=document.createElement('button');b.type='button';b.dataset.chapter=i;
    const n=document.createElement('span');
    n.textContent=String(EPIC_ORDER.indexOf(i)+1).padStart(2,'0');
    b.append(n,document.createTextNode(SC[i].name));b.onclick=()=>go(i,false,'replay');
    return b;
  }));
  const got = store.get('tapes', []), best = store.get('rings', 0);
  $('ends').textContent = [ends.length && ends.length + ' of 2 endings', got.length && got.length + ' of 3 hidden tapes',store.get('stories',[]).length&&store.get('stories',[]).length+' street discoveries', (store.get('discoveries',[])||[]).length&&((store.get('discoveries',[])||[]).length+' optional discoveries'), best > 1 && best + ' perfect blocks in a row'].filter(Boolean).join(', ');
  PB.input.onHome?.();
  if(S.finished)$('begin').focus();
  const storedDiscoveries=store.get('discoveries',[]);const journal=(Array.isArray(storedDiscoveries)?storedDiscoveries:[]).filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.line==='string'&&L[x.line]&&PB.index['v_'+x.line]);
  $('discoveries').hidden=!journal.length;
  $('journal-summary').textContent='Discoveries · '+journal.length+' found';
  $('journal').replaceChildren(...journal.map(entry=>replayButton(entry.title,entry.line)));
  $('discovery-said').textContent='';
  $('collection').hidden=$('collection-link').hidden=!(visited.length||journal.length||got.length||ends.length);
  $('tapes').hidden = !got.length;
  $('reel').replaceChildren(...[...got, ...(store.get('last', false) ? [4] : [])].map(n =>
    replayButton(n===4?'The last tape':'Tape '+n,'x'+n,true)));
  $('said').textContent='';
}
// Cancel title previews on backgrounding. Output route changes are
// transparent to Episode Two, including when an older iOS shell calls in.
function haltTitleAudio(message) {
  ++generation;dispatchEvent(new Event('pb-stop-title-media'));
  PB.cancel(true);PB.me.x=PB.me.z=PB.me.h=0;$('unmute').pause();
  if(PB.ctx){PB.freezeGame();if(message)$('check-status').textContent=message;}
}
// Manual pause and page visibility own the pause state. Do not listen to
// device changes. A stalled audio clock is different: first give the OS
// a chance to recover playback in place without restarting the scene.
let audioAction=0,recovering=false;
function keepAudioActive(){
  // The native app already uses AVAudioSession.playback. Safari's silent
  // element is only needed on the web, and should start inside the gesture.
  if(location.protocol!=='pitchblack:')$('unmute').play()?.catch(()=>{});
}
// Re-open the default device only on request, without guessing what the
// listener is wearing. The stereo sample uses the new output and limiter.
// It bypasses the closed game gate, never entering the scene or its log.
let outputCheck=null;
const reconnectLabel=$('reconnect').textContent;
function stopOutputCheck(message=''){
  const test=outputCheck;
  outputCheck=null;
  if(test){
    test.abort.abort();clearTimeout(test.watchdog);
    for(const voice of test.voices){voice.onended=null;try{voice.stop();}catch{}}
    for(const node of test.nodes)try{node.disconnect();}catch{}
    $('unmute').pause();
  }
  $('reconnect').textContent=reconnectLabel;
  $('output-status').textContent=message;
}
PB.stopOutputCheck=stopOutputCheck;
function canResume(){
  return S.scene>=0&&$('game').classList.contains('paused')&&!$('resume').disabled&&!document.hidden;
}
async function reconnectAndCheck(){
  if(outputCheck){stopOutputCheck();return;}
  if(!canResume())return;
  PB.caseNotes?.stop();
  const test=outputCheck={abort:new AbortController(),voices:[],nodes:[]};
  const action=++audioAction;
  const current=()=>outputCheck===test&&action===audioAction&&canResume();
  keepAudioActive();
  $('reconnect').textContent='Cancel';
  $('output-status').textContent='Reconnecting…';
  let device;
  try{
    device=await PB.reconnectAudio(current);
    if(!current())return;
    $('stall').hidden=true;
    if(!levels.master){stopOutputCheck('Reconnected. Master volume is at zero in Sound mix.');return;}
    $('output-status').textContent='Checking left, then right…';
    const clips=await Promise.all(PB.channelTest.map(n=>PB.localVoice(device,n,test.abort.signal)));
    if(!current())return;
    test.gain=device.createGain();test.gain.gain.value=levels.master;
    test.gain.connect(PB.end);test.nodes.push(test.gain);
    let at=device.currentTime+.07;
    for(const [i,clip] of clips.entries()){
      const v=device.createBufferSource(),pan=device.createStereoPanner(),trim=device.createGain();
      test.voices.push(v);test.nodes.push(v,pan,trim);
      v.buffer=clip;pan.pan.value=i?.96:-.96;
      trim.gain.value=PB.voiceTrim?.[PB.channelTest[i].slice(2)]??1;
      v.connect(pan);pan.connect(trim);trim.connect(test.gain);
      v.start(at);at+=clip.duration+.43;
    }
    $('reconnect').textContent='Stop check';
    test.voices.at(-1).onended=()=>{
      if(current())stopOutputCheck(PBHRTF.deviceFailed?.(device)?'Check finished. Using standard 3D sound. You’re still paused.':'Check finished. You’re still paused.');
    };
    test.watchdog=setTimeout(()=>{
      if(current())stopOutputCheck('The check stalled. Try reconnecting again.');
    },(at-device.currentTime+5)*1000);
  }catch{
    if(current())stopOutputCheck(device?'Reconnected. The test voices couldn’t play. Try Resume.':'Couldn’t reconnect. Your place is safe. Try again or choose Resume.');
  }finally{
    if(outputCheck===test&&!current())stopOutputCheck();
  }
}
$('reconnect').onclick=reconnectAndCheck;
$('output-panel').ontoggle=()=>{if(!$('output-panel').open)stopOutputCheck();};
addEventListener('pagehide',()=>stopOutputCheck());
async function resumeGame(){
  if(!canResume())return;
  stopOutputCheck();
  const action=++audioAction;
  PB.caseNotes?.stop();keepAudioActive();
  try{
    if(PB.ctx.state==='closed')await PB.reconnectAudio(()=>action===audioAction&&canResume());
    // Graph construction can occupy a full audio quantum or more. Wait
    // for a fresh clock sample before scheduling all the restored starts.
    if(action!==audioAction||!canResume())return;
    await PB.resumeAudio(3500);
    if(action===audioAction&&!document.hidden)pause(false);
    else if(document.hidden)PB.freezeGame();
  }catch{
    if(action!==audioAction)return;
    $('unmute').pause();
    $('stall').textContent='Sound is still interrupted. Try Resume again or choose Reconnect & check sound.';
    $('stall').hidden=false;
    $('output-panel').open=true;
  }
}
PB.onStall = async () => {
  if(document.hidden||recovering||S.scene>=0&&$('game').classList.contains('paused'))return;
  if(S.scene<0){
    if(PB.busy()||[...PB.srcs].some(s=>!s.dead&&!s.stopping)){++interruption;haltTitleAudio('Sound interrupted. Select a title control to play it again.');}
    return;
  }
  const action=++audioAction, at=PB.now();
  recovering=true;
  try{
    await PB.resumeAudio(2000);
    await new Promise(resolve=>setTimeout(resolve,180));
  }catch{}finally{recovering=false;}
  if(action!==audioAction||S.scene<0||document.hidden||PB.now()>at)return;
  pause(true);
  $('stall').textContent='The sound was interrupted. Choose Resume when you are ready.';
  $('stall').hidden=false;
};
async function go(i,practice=false,action='advance') {
  if(!EPIC_ORDER.includes(i))return;
  if (busyStart) return;
  if(S.scene<0)PB.beginTitleMedia();
  stopOutputCheck();PB.caseNotes?.stop();busyStart = true; const guard=interruption; ++audioAction;keepAudioActive();
  try { await PB.start(); if(guard!==interruption||document.hidden)return;$('game').focus(); run(i,practice,action); }
  catch(e) {
    $('unmute').pause();
    if(S.scene>=0){$('stall').textContent='Audio could not start. Try again.';$('stall').hidden=false;}
    else{$('ready').textContent='Audio could not start. Try Play again.';$('ready').parentElement.dataset.state='error';}
    console.error(e);
  }
  finally { busyStart = false; }
}
// Tapes, discoveries and the headphone checks share one audio engine.
// Relinquish UI ownership synchronously, even during a slow fetch. A
// previous request finishing late must never restart or stop its successor.
let collectionAudio=null,channelCheck=false;
PB.restoreJourney=()=>{
  if(S.scene>=0||busyStart)return;
  S.saved=store.get('saved',true);S.freed=store.get('freed',null);
  S.finished=false;
  PB.caseNotes?.clearRecent();home();prepareTitle();
};
function releaseCollection(){
  if(!collectionAudio)return;
  const {button,title}=collectionAudio;
  button.textContent=title;button.setAttribute('aria-pressed','false');
  collectionAudio=null;
}
addEventListener('pb-stop-title-media',()=>{
  releaseCollection();
  if(channelCheck){
    channelCheck=false;$('audio-check').disabled=false;
    $('check-status').textContent='Sound check stopped.';
  }
});
PB.beginTitleMedia=()=>{
  if(S.scene>=0||busyStart)return false;
  ++generation;dispatchEvent(new Event('pb-stop-title-media'));
  PB.cancel();PB.me.x=PB.me.z=PB.me.h=0;
  return true;
};
function stopCollection(){
  if(!collectionAudio||S.scene>=0)return;
  const {status}=collectionAudio;
  PB.beginTitleMedia();
  status.textContent='Playback stopped.';
}
function replayButton(title,id,tape=false){
  const button=document.createElement('button');
  button.type='button';button.textContent=title;button.setAttribute('aria-pressed','false');
  const status=$(tape?'said':'discovery-said');
  button.onclick=async()=>{
    if(collectionAudio?.button===button)return stopCollection();
    if(!L[id]||!PB.index['v_'+id]||!PB.beginTitleMedia())return;
    const g=generation,current=()=>g===generation&&S.scene<0&&!document.hidden;
    collectionAudio={button,title,status};
    button.textContent='Stop · '+title;button.setAttribute('aria-pressed','true');
    $('said').textContent=$('discovery-said').textContent='';
    status.textContent=tape?'Loading tape…':'Loading discovery…';
    let hiss;
    try{
      await PB.start();if(!current())return;
      await need(['v_'+id,'tapeon',...(tape?['tapehiss']:[])]);if(!current())return;
      put(0,0);PB.setRoom(.6,.12,3200,.025);
      me_('tapeon',tape ? .50 : .28);await wait(tape ? .45 : .22);if(!current())return;
      const pos={fix:true,x:0,z:-.7};
      if(tape)hiss=play('tapehiss',{...pos,g:.4,loop:true});
      const voice=play('v_'+id,tape?{...pos,g:1.2,ref:3,mode:'poi'}:{mode:'self',g:.95,wet:.02,invariant:true});
      status.textContent=L[PB.lineTake(id)][1];
      await wait(voice.dur+.12);
    }catch(error){
      if(current()&&!(error instanceof PB.Stop))status.textContent='Unable to play this recording. Select it again to retry.';
    }finally{
      hiss?.stop(.16);
      if(g===generation)releaseCollection();
    }
  };
  return button;
}
for (const b of document.querySelectorAll('[name=diff]')) { b.checked = +b.value === S.diff; b.onchange = () => { S.diff = +b.value; store.set('diff', S.diff); }; }
for(const k of levelKeys){
  for(const slider of document.querySelectorAll('[data-level="'+k+'"]')) {
    const check=slider.type==='checkbox';if(check)slider.checked=!!levels[k];else slider.value=Math.round(levels[k]*100);
    slider.oninput=()=>{levels[k]=check?(slider.checked?1:0):+slider.value/100;store.set(k,levels[k]);PB.setLevels(levels);if(k==='master'){PB.caseNotes?.setMaster(levels.master);outputCheck?.gain?.gain.setTargetAtTime(levels.master,PB.ctx.currentTime,.025);}for(const mirror of document.querySelectorAll('[data-level="'+k+'"]')){if(check)mirror.checked=slider.checked;else mirror.value=slider.value;}};
  }
}
PB.channelTest=['v_i3','v_i4'];
$('audio-check').onclick = async () => {
  if(!PB.beginTitleMedia())return;
  channelCheck=true;const g=generation; $('check-status').textContent = 'Checking sound…'; $('audio-check').disabled=true;
  try { await PB.start();if(g!==generation||document.hidden)return;PB.cancel(); put(0,0); PB.setRoom(.5,0); await need(PB.channelTest); if(g!==generation)return;
    for(const [id,x] of [['i3',-1.5],['i4',1.5]]) { const sound=play('v_'+id,{fix:true,x,z:-.1,g:1.2,mode:'poi',wet:0}); await wait(sound.dur+.45); }
    if(g===generation)$('check-status').textContent='If left and right were reversed, swap your headphones. Set a comfortable volume, then play.';
  } catch(e) { if(g===generation&&!(e instanceof PB.Stop))$('check-status').textContent='Sound check failed. Try again.'; }
  finally { if(g===generation){channelCheck=false;$('audio-check').disabled=false;} }
};
$('repeat').onclick = repeat; $('survey').onclick=survey;
const surveyButton=$('survey');setInterval(()=>{const hide=S.mode!=='walk'||!Array.isArray(S.surveyLandmarks)||!S.surveyLandmarks.length;if(surveyButton.hidden!==hide)surveyButton.hidden=hide;},250);
PB.go = go; PB.scenes = SC;
window.render_game_to_text = () => JSON.stringify({scene:S.scene,name:SC[S.scene]?.name||'Title screen',area:S.area||null,mode:S.mode,world:S.world||null,chapter:SC[S.scene]?.id||null,choiceKind:S.choiceKind||null,paused:$('game').classList.contains('paused'),caption:$('cap').textContent,falls:S.falls,controls:[...$('pad').querySelectorAll('button')].map(b=>b.textContent),audio:PB.ctx?.state||'not started'});
$('begin').onclick=()=>{
  const current=store.at();
  if(!current){go(0);return;}
  $('replace-scene').textContent=SC[current].name;
  $('start-over').showModal();$('keep-place').focus();
};
$('keep-place').onclick=()=>$('start-over').close();
$('new-story').onclick=()=>{$('start-over').close();go(0);};
$('practice-combat').onclick=()=>go(8,true);
$('cont').onclick=()=>go(store.at()??0,false,'continue');
$('pause').onclick=()=>pause(true);
$('resume').onclick=resumeGame;
$('quit').onclick=()=>{home();($('cont').hidden?$('begin'):$('cont')).focus();};
$('again').onclick=()=>go(S.scene,S.practice,'restart');
for(const b of document.querySelectorAll('[data-option]')){
  const option=b.dataset.option;
  b.checked=option==='caps'?S.wantCaps:option==='linger'?linger:toggleHolds;
  b.onchange=()=>{
    const value=b.checked;
    store.set(option,value);
    if(option==='caps'){
      S.wantCaps=value;
      if(!value)caption('');
      else if(asked||activeSpeech().length)caption(asked||activeSpeech()[0].asset.slice(2));
    }else if(option==='linger'){
      linger=value;
    }else{
      toggleHolds=value;clearInput();updateControls();
    }
    for(const mirror of document.querySelectorAll('[data-option="'+option+'"]'))mirror.checked=value;
  };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden)return;++interruption;PB.caseNotes?.stop();if(S.scene>=0)pause(true);else haltTitleAudio(''); });
addEventListener('contextmenu', e => { if (S.scene >= 0) e.preventDefault(); });
for(const link of document.querySelectorAll('.menu-links a, .in a[href="#home"]')){
  link.addEventListener('click',e=>{
    e.preventDefault();
    const section=document.querySelector(link.getAttribute('href'));
    if(section.tagName==='DETAILS')section.open=true;
    const focus=section.id==='home'?($('cont').hidden?$('begin'):$('cont')):section.querySelector('summary')||section;
    focus.focus({preventScroll:true});section.scrollIntoView({block:'start'});
  });
}
let titleLoad=0;
home();
// fetch the opening before anyone presses Play
function prepareTitle(){
  const request=++titleLoad;
  const scene=store.at()??0;
  const ready=$('ready'),retry=$('retry-load');
  if(retry)retry.hidden=true;
  ready.textContent='Loading sound';
  ready.parentElement.dataset.state='loading';
  PB.fetchAll(PB.chapterSounds(SC[scene]?scene:0),fraction=>{
    const progress=$('load-progress'); if(progress&&request===titleLoad)progress.value=fraction;
  }).then(()=>{if(request!==titleLoad)return;ready.textContent='Sound ready';ready.parentElement.dataset.state='ready';},()=>{
    if(request!==titleLoad)return;
    ready.textContent='Sound download interrupted.';ready.parentElement.dataset.state='error';
    if(retry)retry.hidden=false;
  });
}
$('retry-load')?.addEventListener('click',prepareTitle);
prepareTitle();
}
