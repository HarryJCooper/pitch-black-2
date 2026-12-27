/* Pitch Black, episode two: the scenes. */
'use strict';
{
const { need, play, silence, wait, until, me, rel, clamp, rnd, pick, ticks, now } = PB;
const $ = i => document.getElementById(i), L = PB.lines;
// Overnight story is a new campaign. Copy only accessibility/preferences from
// the earlier native app; preserve all original progress and trophies in its namespace.
try{if(!localStorage.getItem('pbnight.migrated')){for(const k of ['diff','caps','master','ambience','music','guide'])for(const prefix of ['pbdirector.','pbopening.','pbcommercial.']){const v=localStorage.getItem(prefix+k);if(v!==null&&localStorage.getItem('pbnight.'+k)===null)localStorage.setItem('pbnight.'+k,v);}localStorage.setItem('pbnight.migrated','1');}}catch(e){}
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('pbnight.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('pbnight.' + k, JSON.stringify(v)); } catch (e) {} } };
const S = PB.state = { saved: store.get('saved', true), scene: -1, diff: store.get('diff', 1), aid: null, mode: 'none', caps: store.get('caps', true), falls: 0, freed: store.get('freed', null) };

// how forgiving the timing is: gentle, standard, sharp
const soft = () => [1.35, 1, .82][S.diff], pace = () => [1.18, 1, .9][S.diff];

// ------------------------------------------------------------------ input
const held = PB.held = {}; let presses = [], epoch = 0; const downKeys = new Map();
function clearInput() { epoch++; for (const k in held) held[k] = false; presses = []; downKeys.clear(); for (const b of document.querySelectorAll("#pad button.on")) b.classList.remove("on"); }
const EPIC_KEYS={};
const MODES = {
  none: [], skip: [['skip', 'Skip']],
  choice: [['L', 'Left'], ['R', 'Right']],
  ride: [['L', 'Lean left'], ['R', 'Lean right']],
  walk: [['L', 'Turn left'], ['F', 'Walk'], ['R', 'Turn right'], ['Z', 'Hold to listen'],['I','Interact']],
  pong: [['L', 'Hit left'], ['R', 'Hit right']],
  nave: [['F', 'Hold to walk'],['L','Throw left'],['R','Throw right']],
  feet: [['L', 'Left foot'], ['R', 'Right foot']],
  dial: [['L', 'Turn left'], ['R', 'Turn right'], ['A', 'Press']],
  bells: [['L', 'Left'], ['M', 'Middle'], ['R', 'Right']],
  arena: [['L','Step left'],['F','Advance'],['R','Step right'],['B','Retreat'],['G','Guard'],['A','Strike']],
};
function registerMode(name,defs,keys={}) { if(MODES[name])throw new Error('Duplicate control mode '+name); MODES[name]=defs.map(v=>[...v]);EPIC_KEYS[name]={...keys}; }
let lastSaid = null, lastSaidPos = null, asked = null;
function mode(m, labels) {
  if (m === 'choice') { asked = lastSaid; caption(asked); } else if (asked) { const q = asked; asked = null; uncap(q); }
  clearInput(); S.mode = m; $('repeat').disabled = m === 'none' || m === 'skip'; $('survey').hidden=m!=='walk'||!Array.isArray(S.surveyLandmarks)||S.surveyLandmarks.length===0;
  const pad = $('pad'); const focusedPad = pad.contains(document.activeElement); pad.className = 'm-' + m + (m==='walk'&&(S.scene===2||S.scene>=11||!!S.world?.part)?' market-walk':'');
  pad.replaceChildren(...MODES[m].filter(([k])=>k!=='I'||S.scene===2||S.scene>=11||!!S.world?.part||m!=='walk').map(([k, t], i) => { const b = document.createElement('button'); b.id = 'k' + k; b.className = 'k' + k; b.type = 'button'; b.textContent = labels ? labels[i] : t; bind(b, k); return b; }));
  if(focusedPad) $('game').focus();
}
function press(k, on) {
  if(on&&k==='I'&&surveyActive)cancelSurvey();
  if(k==='I'&&S.scene!==2&&S.scene<11&&S.mode==='walk'&&!S.world?.part)return;
  if (on && (S.scene < 0 || $('game').classList.contains('paused') || !MODES[S.mode].some(([x])=>x===k))) return;
  if (on && !held[k]) { presses.push({ k, t: now() }); if (presses.length > 32) presses.shift(); }
  held[k] = on; const b = $('k' + k); b && b.classList.toggle('on', on);
}
function bind(b, k) {
  let pointerEpoch = -1, clicked = false;
  const up = () => { if (pointerEpoch === epoch) press(k, false); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); clicked = true; pointerEpoch = epoch; try { b.setPointerCapture(e.pointerId); } catch (x) {} press(k, true); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up);
  // A native keyboard/assistive click has detail 0. Give it an actual press; a
  // physical pointer already produced one and must not trigger a second action.
  b.addEventListener('click', e => { if (e.detail === 0 || !clicked) { const id = epoch; press(k, true); setTimeout(() => { if (id === epoch) press(k, false); }, (S.mode==='epb-latch'&&k==='A')?1700: ['F','Z','L','R','B','G','M'].includes(k) && (S.mode==='arena'||S.scene>=11||!!S.world?.part) ? 1200 : (k === 'F' || k === 'Z' ? 1200 : 120)); } clicked = false; });
}
const KEYS = { ArrowDown:'B', s:'B', ArrowLeft: 'L', a: 'L', ArrowRight: 'R', d: 'R', ArrowUp: 'F', w: 'F', e:'I' };
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (S.scene >= 0) pause(!$('game').classList.contains('paused')); return; }
  if (S.scene < 0 || $('game').classList.contains('paused') || e.repeat) { if (S.scene >= 0 && /Arrow| /.test(e.key) && !$('game').classList.contains('paused')) e.preventDefault(); return; }
  if (e.key === 'h' || e.key === 'H') { e.preventDefault(); return repeat(); }
  if((e.key==='p'||e.key==='P')&&S.mode==='walk'&&Array.isArray(S.surveyLandmarks)){e.preventDefault();survey();return;}
  const focus = document.activeElement;
  if ((e.key === ' ' || e.key === 'Enter') && focus && focus.matches('button') && focus !== document.body) return;
  const k = keyFor(e); if (k && MODES[S.mode].some(([x])=>x===k)) { e.preventDefault(); downKeys.set(e.code || e.key, k); press(k, true); }
});
addEventListener('keyup', e => { const id = e.code || e.key, k = downKeys.get(id); downKeys.delete(id); if (k) press(k, false); });
addEventListener('blur', clearInput);
function keyFor(e) {
  const custom=EPIC_KEYS[S.mode]; if(custom){const key=e.key===' '||e.key==='Enter'?'space':e.key, alias={a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'}[key.toLowerCase()], found=custom[key]??custom[key.toLowerCase()]??(alias?custom[alias]:undefined);if(found!==undefined)return found;} 
  if (e.key === ' ' || e.key === 'Enter') return { skip: 'skip', walk: 'Z', dial: 'A', arena: 'A', nave: 'F', bells: 'M' }[S.mode];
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
async function chosen(){
  const question=lastSaid,from=lastSaidPos;let beat=now()+.7,again=now()+13;
  const p = await until(() => {
    const t=now();
    if(t>=beat){beat=t+1.45;if(PB.focus<.2)play('heart',{mode:'self',g:.20});}
    if(t>=again){const v=question?bark(question,from||undefined):null;again=t+(v?.dur||0)+24;}
    return take('LR');
  });
  for(const v of activeSpeech())if(v.voiceLane==='hint')v.stop(.08);
  return p;
}

// ------------------------------------------------------------------ voices
const WHO = { sys: '', finn: 'Finn', ear: 'Finn', lar: 'Lara', pro: 'You', sla: 'Slater', cha: 'Charlie', mask: 'Captain', mum: 'Mother', tape: 'Tape', tan: 'Tannoy', w1: 'Warden', w2: 'Warden', bnc: 'Doorman', la: 'Lad', lb: 'Other lad', v1: 'Candle seller', v2: 'Mirror seller', v3: 'Snack seller', pre: 'Preacher', bel: 'Bell ringer', seller:'Seller',courier:'Courier',passer:'Passer-by',archivist:'Archivist' };
function caption(id) { const l = L[id], c = $('cap'); c.replaceChildren(); delete c.dataset.id; if (!l || !S.caps) return; const w = WHO[l[0]]; if (w) { const b = document.createElement('b'); b.textContent = w; c.append(b, ' '); } c.append(l[1]); c.dataset.id = id; }
const uncap = id => { if ($('cap').dataset.id === id) caption(asked || ''); };
// where each voice sits if the scene does not say
const HOME = { sys: { mode: 'self', g: .9, wet: 0 }, pro: { mode: 'self', g: .85, wet: .025 }, ear: { fix: true, x: .5, z: -.12, g: 1.35, ref: 3, wet: .02 }, finn: { fix: true, x: .15, z: -1.1, g: 1.1, ref: 3, wet: .1 }, tan: { x: 6, z: -14, y: 6, g: 2.2, ref: 5, wet: .7 } };
// Anyone the scene forgot to place stands next to you. Without this they spoke from inside your own head.
const BESIDE={fix:true,x:.55,z:-1.1,g:1.15,ref:3,wet:.11};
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
let requestedVoice=false;
const quietVoice={dur:0,dead:true,stopping:true,g:0,stop(){}};
function activeSpeech(){return [...PB.srcs].filter(s=>liveVoice(s)&&s.voiceLane&&s.voiceLane!=='ambient');}
function syncSpeechFocus(){
  // Include directly staged positional testimony as well as foreground
  // line players, but never promote crowds to the foreground lane.
  const active=[...PB.srcs].filter(s=>liveVoice(s)&&(s.voiceLane&&s.voiceLane!=='ambient'&&s.focusEligible!==false||!s.voiceLane&&s.mode==='poi'));
  PB.focusEnd=Math.max(now(),...active.map(s=>s.voiceEnd||((s.startedAt||now())+s.dur)));
}
// A voice cut short must stop holding the floor, or whatever waits for it waits in silence.
PB.onVoiceStop=()=>syncSpeechFocus();
async function say(id,pos,{gap=null,skip=true}={}){
  const l=L[id];if(gap===null)gap=narrativeBeat(l);
  // Authored dialogue has priority over incidental navigation barks. Direct
  // distant crowd voices stay spatially in the world and are not dialogue.
  for(const b of activeSpeech())if(b.voiceLane==='hint'||b.voiceLane==='direct')b.stop(.055);
  for(const a of PB.srcs)if(liveVoice(a)&&a.voiceLane==='ambient')a.stop(.09);
  // Protect the first consonant without inserting a delay in an already
  // quiet/ducked exchange. Anticipatory fade is below a normal turn gap.
  if(PB.focus<.3){PB.prepareSpeech?.(.17);await wait(.10);}
  const o={voiceLane:'script',mode:'poi',g:1.15,ref:3,...(HOME[l[0]]||!pos&&l[0]!=='tape'&&BESIDE||{}),...(pos||{})};
  const s=play('v_'+id,o),voiced=s.asset?.startsWith('v_')?s.asset.slice(2):id;
  s.voiceLane='script';s.focusEligible=true;s.voiceEnd=now()+s.dur;syncSpeechFocus();caption(voiced);lastSaid=voiced;lastSaidPos=pos||null;
  const end=s.voiceEnd+gap,show=skip&&S.mode==='none';if(show)mode('skip');
  await until(()=>now()>=end||(show&&take(['skip'])));
  if(show&&S.mode==='skip')mode('none');
  if(now()<end-gap)s.stop(.05);syncSpeechFocus();uncap(voiced);PB.caseNotes?.record(id,voiced,S.scene,S.practice);return s;
}
const bark=(id,pos)=>{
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
  caption(voiced);syncSpeechFocus();const noteScene=S.scene,notePractice=S.practice;wait(s.dur+.3).then(()=>{if($('cap').dataset.id===voiced)uncap(voiced);if(S.scene===noteScene&&!s.stopping)PB.caseNotes?.record(id,voiced,noteScene,notePractice);syncSpeechFocus();},()=>{});return s;
};
/* Optional exploration has intentional exits. Simply walking past the main
   destination must never confiscate a player's chance to investigate.
   Entering range gives a contextual spoken cue once; Interact alone commits. */
function setConfirmGoal(goal,r,line){
  S.goal={...goal,confirm:true,confirmRadius:r,confirmLine:line,confirmPrompted:false};
  return S.goal;
}
function confirmArrival(goal,r,map,line){
  if(rel(goal.x,goal.z).d>=r||(map&&!map.sight(me,goal)))return false;
  if(take('I')){
    for(const src of PB.srcs)if(src.n==='v_'+line&&!src.dead&&!src.stopping)src.stop(.06);
    syncSpeechFocus();return true;
  }
  if(S.goal?.confirm&&!S.goal.confirmPrompted&&PB.focus<.18&&![...PB.srcs].some(x=>x.n.startsWith('v_')&&x.g&&!x.dead&&!x.stopping)){
    S.goal.confirmPrompted=true;bark(line);
  }
  return false;
}
/* The Repeat button: says what to do again, whenever it is wanted. */
function repeatImpl() { if(S.mode==='walk'&&S.goal?.confirm&&rel(S.goal.x,S.goal.z).d<S.goal.confirmRadius&&(!PB.map||PB.map.sight(me,S.goal))){bark(S.goal.confirmLine);return;} if(S.replayAction){S.replayAction();return;} if(S.mode==='walk'&&S.scene===2&&S.world?.tapeReady&&!S.goal?.listen){bark('n4m_tape_near');return;} if(S.mode==='walk'&&S.scene===2&&S.world?.near&&!S.goal?.listen){bark('lw_nearPerson');return;} if(S.mode==='walk'&&(S.scene===2||S.scene===7)&&S.nav&&!S.goal?.listen){const a=rel(S.nav.x,S.nav.z).a;bark(Math.abs(a)<.4?'hf':Math.abs(a)>2.3?'hb':a<0?'hl':'hr');return;} if (S.mode === 'bells' && S.replayTune) { S.replayTune(); return; } const id = S.aid; if(S.mode==='arena'&&id&&!combatAsset(id)){combatHint(id);return;} if (!id || S.mode === 'none' || S.mode === 'skip' || [...PB.srcs].some(s => s.n === 'v_' + id && s.g)) return; bark(id, HOME[L[id][0]] ? {} : { fix: true, x: .1, z: -1.2, g: 1.2 }); }
function repeat(){requestedVoice=true;try{return repeatImpl();}finally{requestedVoice=false;}}
// Survey is opt-in and separate from Repeat/main-route guidance. It never
// moves the listener, names an undiscovered object or runs during a danger mode.
let surveyLast=-99,surveyCursor=0,surveyActive=false,surveyRevision=0,surveyHintAt=-999,surveyFacing=null,surveyOrigin=null;
function cancelSurvey(){surveyRevision++;surveyActive=false;for(const a of PB.srcs)if(a.n==='v_no_survey_hint'||a.n==='v_no_survey_empty'||(a.n.startsWith('ns_survey_knock')||a.n.startsWith('v_n5o_bearing_')))a.stop(.05);syncSpeechFocus();}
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
    for(let i=0;i<2;i++){if(rev!==surveyRevision||S.scene!==scene||S.mode!=='walk'||PB.map!==map)return;fx('ns_survey_knock'+i,{x:place.x,z:place.z,mode:'poi',skipMap:true,g:.94,ref:7,wet:.14,rate:.98+i*.04,invariant:true});await wait(.24);}
    if(levels.bearing&&rev===surveyRevision&&S.scene===scene&&S.mode==='walk'&&PB.map===map){const v=bark('n5o_bearing_'+label);if(v.dur>0)await wait(v.dur+.05);}
    if(S.caps&&S.scene===scene&&S.mode==='walk'&&!$('cap').dataset.id){const text='An unexplored sound: '+label+'.';$('cap').textContent=text;wait(2.2).then(()=>{if($('cap').textContent===text)$('cap').textContent='';},()=>{});}
  }catch(e){if(!(e instanceof PB.Stop))console.warn('Survey',e);}
  finally{if(rev===surveyRevision)surveyActive=false;}
}
/* A hidden tape. Found ones stay found, and can be heard again from the title page. */
async function tape(n) {
  const got = store.get('tapes', []); if (!got.includes(n) && n < 4) store.set('tapes', [...got, n].sort()); if (n === 4) store.set('last', true);
  me_('tapeon', .5); await wait(.5); const h = play('tapehiss', { fix: true, x: 0, z: -.7, g: .4, loop: true }); await say('x' + n, { fix: true, x: 0, z: -.7 }); h.stop(.2); await wait(.2);
}
const fx = (n, o) => play(n, { ref: 3, ...o });
const me_ = (n, g = .6) => play(n, { mode: 'self', g });
const put = (x, z, h = 0) => { me.x = x; me.z = z; me.h = h; };
const V = (...p) => Object.keys(L).filter(k => p.some(q => typeof q === 'string' ? k === q : q.test(k))).map(k => 'v_' + k);
const tick = f => { ticks.add(f); return () => ticks.delete(f); };

// ------------------------------------------------------------------ 0. in the dark
// Opening direction: sound first, a close memory, then a choice with consequence.
// Deliberately unequal beats; leave silence after the disturbing voice and do
// not interrupt the memory with a technical tutorial. Channel practice is on
// the title screen and remains available separately.
const SC = [];
SC.push({ name: 'In the dark', need: () => [...V('i3','i4','op_title','no_mother','no_you','no_memory','no_shaun','no_saved','no_left'), 'mbox', 'boom', 'woosh', 'mdark','ns_memory_metal', 'ok', 'heart', 'breath', 'chain', 'wind'], async go() {
  PB.setRoom(1.8,.42,2300,.05); put(0,0);
  // Start in an almost empty, close space. The air and music box give the
  // listener a point to locate before anything speaks.
  const air=play('wind',{mode:'bed',loop:true,g:.075});
  const box=play('mbox',{x:-4,z:5,g:.66,mode:'poi',wet:.65}); let theta=-2.45;
  const endBox=tick(dt=>{theta+=dt*.16;box.x=Math.sin(theta)*4;box.z=-Math.cos(theta)*4;});
  const breath=play('breath',{fix:true,x:.4,z:.55,g:.5,ref:1.8,wet:.05});
  // No title preamble: orient to an acoustic place, then a close presence interrupts.
  await wait(.82); me_('heart',.20); await wait(.38);
  air.fade(.025,.4); box.fade(.21,.55);
  await say('no_mother',{fix:true,x:.28,z:.88,g:1.42,ref:2,wet:.06},{gap:.12});
  await say('no_you',null,{gap:.04});
  await say('no_memory',{fix:true,x:.28,z:.88,g:1.42,ref:2,wet:.06},{gap:.20});
  // A moment of genuine quiet after Mother; distant metal collapses into the
  // recollection of the pumping station. No dialogue competes with this beat.
  box.stop(.32);endBox();breath.stop(.1);air.fade(.004,.28);
  await wait(.86);fx('ns_memory_metal',{x:-3,z:-5,g:.95,ref:5,wet:.50});
  await wait(.48);me_('boom',.19);air.fade(.075,.35);await wait(.80);
  S.aid='no_shaun';await say('no_shaun',null,{skip:false,gap:.04});
  mode('choice',['Yes, I saved him','No, I left him']);
  const p=await chosen();S.saved=p.k==='L';store.set('saved',S.saved);mode('none');
  // The decision is felt through memory, not as a score. A hand on stone or
  // the empty space where the survivor should be. It is acknowledged immediately.
  fx('chain',{fix:true,x:S.saved?-.25:-1.9,z:S.saved?-.55:-4,g:S.saved?.65:.27,wet:S.saved?.07:.48});
  if(S.saved)fx('breath',{fix:true,x:-.2,z:-.43,g:.28,wet:.025,ref:2});
  await wait(S.saved?.24:.92);
  await say(S.saved?'no_saved':'no_left',null,{gap:S.saved?.30:.55});
  // The title is a reveal following the player's choice, not a preamble.
  const theme=play('mdark',{mode:'music',g:.48,loop:false});
  await wait(.42);await say('op_title',null,{gap:.04});
  theme.stop(.38);air.stop(.25);
  me_('woosh',.38);await wait(.43);silence(.35);
} });

// ------------------------------------------------------------------ 1. the ride
/* The bike is a machine with a speed, not a loop. Three recordings of one engine are mixed by
   revs, revs follow the gearbox, and tyres, air and the roadside all follow the same speed. The
   engine lives below 400 Hz and the Megapedes above 1 kHz, so neither can hide the other. */
function motorbike(){
  const at={fix:true,mode:'poi',priority:'critical',ref:3,wet:.03,loop:true,g:0};
  const layers=[['quad_idle',1650],['quad',3500],['quad_hard',5600]].map(([n,base])=>({base,s:play(n,{...at,x:0,y:-.75,z:-.45})}));
  const tyres=[-1,1].map((side,i)=>({side,s:play('quad_tyre'+i,{...at,x:side*.95,y:-1.0,z:.12})}));
  const air=[-1,1].map((side,i)=>({side,s:play('wind',{...at,x:side*1.0,z:-.22,wet:0,rate:1.12+i*.17})}));
  const B={v:0,target:0,rpm:1500,lean:0,threat:false,level:1,road:0};
  let gear=0,shift=0,nextPost=9,nextBump=now()+3.4,flare=0,post=0,postSide=1,left=false;
  const tops=[.30,.58,1.25];
  B.go=v=>{B.target=v;};
  B.jolt=()=>{flare=-.5;B.v*=.62;};
  B.drive=()=>{flare=.62;}; // out of the lean and back on the throttle
  B.rideOff=()=>{left=true;gear=0;const t0=now();tick((dt,t)=>{const d=1+Math.pow(t-t0,1.7)*7;for(const q of [...layers,...tyres]){q.s.fix=false;q.s.z=-d*.92-.3;q.s.x=(q.side||0)*.5+d*.42;q.s.y=-.7;}});};
  tick((dt,t)=>{
    B.v+=(B.target-B.v)*Math.min(1,dt*(B.target>B.v?.95:1.9));
    if(shift<=0&&gear<2&&B.v>tops[gear]&&B.target>B.v+.01){gear++;shift=.20;}
    if(shift<=0&&gear>0&&B.v<tops[gear-1]*.72){gear--;shift=.14;}
    shift-=dt;flare*=Math.pow(.02,dt);
    const lo=gear?tops[gear-1]*.72:0,k=clamp((B.v-lo)/(tops[gear]-lo),0,1.1),hill=(Math.sin(B.road/19)*.6+Math.sin(B.road/8.3+1)*.4)*Math.min(1,B.v),pull=clamp((B.target-B.v)*3+hill*.45-Math.abs(B.lean)*.5,-.5,1);
    const want=B.v<.03?1500:(gear?2500:1900)+k*2700+pull*520+Math.sin(t*2.3)*70+Math.sin(t*7.1)*45+flare*1400-(shift>0?900:0)+hill*330-Math.abs(B.lean)*430; // the road rises and dips; you ease off to lean
    B.rpm+=(want-B.rpm)*Math.min(1,dt*9);
    const voice=1-.42*PB.focus,clear=B.threat?.62:1,x=Math.log2(B.rpm/1650)/Math.log2(5600/1650)*2;
    layers.forEach((q,i)=>{const w=Math.cos(clamp(Math.abs(x-i),0,1)*Math.PI/2);q.s.g=w*B.level*voice*clear*(.62+.34*Math.min(1,B.v)+.12*pull)*(shift>0?.45:1);q.s.speed(clamp(B.rpm/q.base,.55,1.7),.03);if(!left)q.s.x=B.lean*.35;});
    for(const q of tyres){q.s.g=Math.pow(Math.min(1.1,B.v),.8)*.40*voice*clear*(1+.55*B.lean*q.side);q.s.speed(clamp(.45+B.v*.75,.4,1.5),.05);}
    for(const q of air){q.s.g=left?0:Math.pow(Math.min(1.15,B.v),1.5)*.105*(1-.25*PB.focus)*(1+.22*Math.sin(t*1.7+q.side)*Math.sin(t*.61))*clear*(1+.45*B.lean*q.side);}
    if(left)return;
    B.road+=B.v*17*dt;
    if(B.road>nextPost){nextPost=B.road+(PB.focus>.3?rnd(13,24):rnd(7,17));
      // Things keep going by while people talk, further out and softer. A road that stops for a conversation is a parked bike.
      if(!B.threat&&B.v>.35){postSide=Math.random()<.72?-postSide:postSide;const v=B.v*17,s=fx('ride_post'+(post++%4),{x:postSide*(rnd(1.7,2.9)+PB.focus*.9),z:-v*.23,g:.72-.26*PB.focus,ref:3,wet:.02});
        const side0=Math.sign(s.x);
        // Steer one way and the roadside slides the other. It never crosses over you, so left stays left.
        const off=tick(d=>{s.z+=v*d;s.x=side0*clamp(side0*s.x-side0*B.lean*B.v*3.4*d,.85,4.6);if(s.dead)off();});}
    }
    if(t>nextBump){nextBump=t+rnd(2.2,5.6)/Math.max(.35,B.v);if(B.v>.3&&!B.threat){flare=.75;fx('quad_bump'+Math.floor(rnd(0,3)),{fix:true,mode:'poi',x:rnd(-.25,.25),y:-.9,z:-.35,g:.44*voice,wet:.03});}}
  });
  return B;
}
SC.push({ name: 'The ride', need: () => [...V(/^r/, 'no_wake','no_docs','no_question','no_dodge','no_good','no_miss','no_saved_cb','no_saved_pro','no_left_cb','no_left_pro','no_sound','no_quiet','no_now','no_queen','no_city','no_radio','no_parting','no_finn_reply'), 'quad_idle','quad','quad_hard','quad_tyre0','quad_tyre1','quad_bump0','quad_bump1','quad_bump2','quad_slide0','quad_slide1','quad_start','ride_post0','ride_post1','ride_post2','ride_post3','mega_call0','mega_call1','mega_call2','mega_miss0','mega_miss1','mega_hit0','mega_hit1','wind', 'mega', 'queen', 'crash', 'lean0', 'mride', 'point', 'siren', 'heart', 'cloth', 'zin', 'breath','ns_wind_shear'], async go() {
  PB.setRoom(.5,.09,5100,.025);put(0,0);
  const finn={fix:true,x:.1,z:-.95,g:1.35};
  // Someone climbs on, the starter turns, the engine catches: the listener knows what
  // they are sitting on before anything has to be understood from it.
  me_('cloth',.34);await wait(.22);
  fx('quad_start',{fix:true,mode:'poi',x:0,y:-.75,z:-.45,g:.95,ref:3,wet:.04});await wait(.92);
  const bike=motorbike();await wait(.30);bike.go(.42);
  await say('no_wake',finn,{gap:.03});bike.go(.72);await wait(.55);
  // One call on each side, on their own, before the rule is spoken.
  bike.threat=true;
  for(const [side,i] of [[-1,0],[1,1]]){fx('mega_call'+i,{fix:true,x:side*7,z:-5,g:2.3,ref:6,mode:'poi',wet:.10});await wait(.62);}
  await say('no_dodge',finn,{gap:.025});bike.threat=false;
  let lean=0,leanT=-9,sway=0,hits=0,helpQueued=false,calls=0;
  S.aid='no_dodge';mode('ride');
  // Repeat is an explicit request for help, not permission to mask a live
  // directional threat. Deliver it in the next safe breath.
  S.replayAction=()=>{helpQueued=true;};
  const music=play('mride',{mode:'music',loop:true,g:.16,sync:true});
  tick((dt,t)=>{const p=take('LR');if(p){const to=p.k==='L'?-1:1;if(to!==lean||t-leanT>.5){fx('quad_slide'+(to<0?0:1),{fix:true,mode:'poi',x:to*.38,y:-.95,z:.1,g:.30,wet:.03});fx('lean0',{fix:true,mode:'poi',x:to*.3,z:-.5,g:.16});}lean=to;leanT=t;}
    const go=S.mode==='ride'&&leanT>=0?lean:0;sway+=(go-sway)*Math.min(1,dt*6);bike.lean=sway;
  });
  /* One attack. It breaks out 48 degrees to one side with a call, so the side is certain from the
     first instant, then it runs in until it is level with your ear. Loudness, legs and pitch all
     say how close. The answer is judged only when it arrives. */
  async function mega(side,T,big){
    const t0=now(),base=big?.80:rnd(.95,1.08);lean=0;leanT=-9;bike.threat=true;
    const from={x:side*10.6,z:-9.5},m=play('mega',{fix:true,loop:true,...from,g:3.6,ref:4,mode:'poi',rate:base*1.07,wet:.08});
    const call=fx('mega_call'+(calls++%3),{fix:true,...from,g:big?3.0:2.5,ref:6,mode:'poi',rate:big?.78:rnd(.94,1.08),wet:.10});
    let k=0;const off=tick((dt,t)=>{k=(t-t0)/T;const c=Math.min(1,k),d=1.45+12.75*Math.pow(1-c,1.2),a=(48+38*c*c)*Math.PI/180;
      m.x=side*d*Math.sin(a)-sway*1.3;m.z=-d*Math.cos(a);m.g=3.6-1.5*c;if(!call.dead){call.x=m.x;call.z=m.z;}});
    await until(()=>k>=1);off();
    const ok=leanT>t0&&lean===-side;
    if(ok){
      const s=fx('mega_miss'+(calls%2),{fix:true,x:side*1.15,z:-.35,g:1.35,ref:3,mode:'poi',wet:.06});me_('point',.10);
      m.speed(base*.86,.05);const away=tick(dt=>{m.z+=11*dt;m.x+=side*2.2*dt;s.z+=5.5*dt;if(m.dead&&s.dead)away();});
    }else{
      fx('mega_hit'+(calls%2),{fix:true,x:side*.7,z:-.25,g:1.35,ref:3,mode:'poi',wet:.06});me_('breath',.5);hits++;bike.jolt();
      m.x=side*.9;m.speed(base*.92,.05);const away=tick(dt=>{m.z+=6*dt;if(m.dead)away();});
    }
    // The old threat is behind and gone before the next one calls.
    m.stop(ok?.34:.42);bike.threat=false;await wait(ok?.42:.55);if(lean)bike.drive();lean=0;return ok; // back upright once it has gone
  }
  let good=0;let lastWarning='';
  async function wave(spec,big=false){
    for(let i=0;i<spec.length;i++){
      const [side,T,space]=spec[i];const ok=await mega(side,T*pace(),big);
      if(helpQueued){
        helpQueued=false;mode('none');music.fade(.045,.22);
        await say('no_dodge',finn,{skip:false,gap:.06});music.fade(big?.46:.32,.25);mode('ride');
      }
      if(ok){good++;await wait(space);}
      else {
        // Space feedback only once the cue has passed; do not begin the
        // next approach while the line is audible.
        await wait(.12);
        if(hits>=4){
          hits=0;S.falls++;mode('none');music.fade(.08,.3);
          await say('rx',finn,{skip:false,gap:.1});
          music.fade(big?.46:.32,.3);mode('ride');i=Math.max(-1,i-2);
        }else if(!big){
          const choices=['rb1','rb2','rb3'].filter(k=>k!==lastWarning);lastWarning=pick(choices);
          mode('none');await say(lastWarning,finn,{skip:false,gap:.05});mode('ride');
        }
        await wait(Math.max(.12,space*.55));
      }
    }
  }
  // First pair: a readable answer on both sides, followed by a brief calm
  // that gives weight to the rescued/left Shaun history.
  bike.go(.80);await wait(.35);
  await wave([[-1,3.4,.45],[1,3.0,.12]]);
  mode('none');music.fade(.03,.28);bike.go(.55);
  await say(good===2?'no_good':'no_miss',finn,{gap:.055});
  await say('no_docs',finn,{gap:.06});await say('no_question',null,{gap:.08});
  await say(S.saved?'no_saved_cb':'no_left_cb',finn,{gap:.07});await say(S.saved?'no_saved_pro':'no_left_pro',null,{gap:.20});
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
  footstep(-1,{surface:'grit',g:1.05,wet:.08});await wait(.24);footstep(1,{surface:'grit',g:1.15,wet:.08});await wait(.30);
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
    for(let i=path.length-1;i>=0;i--)if(Math.hypot(path[i].x-me.x,path[i].z-me.z)>.65&&sight(me,path[i]))return path[i];
    // At a concave turn the nearby visible anchor can be under .65m
    // away while the next BFS tile is behind a wall. Never skip it.
    for(let i=path.length-1;i>=0;i--)if(sight(me,path[i]))return path[i];
    return a;
  }
  function zone(x,z){return zones.find(v=>v.test(x,z))||zones.at(-1);}
  return {inside,clear,sight,route,zone};
}
/* ---- the player's own feet. Every step in the game comes through here: a real recording for the
   floor underfoot, left then right, never the same take twice, on the channel that neither speech
   nor the environment slider can push out of hearing. */
const SURFACES=['stone','wet','metal','wood','grit','soft'];
const STEP_CLIPS=SURFACES.flatMap(s=>[...[0,1,2,3,4].map(i=>'st_'+s+i),'st_'+s+'_turn0','st_'+s+'_turn1']).concat('heart','cloth');
const FLOORS=[
  [/sluice walkway|catwalk|service grate|gantry|relay deck|conduit|Machine workshop|calibration bay|Maintenance bypass$|Maintenance passage/i,'metal'],
  [/overflow|low service bay|sluice chamber|drainage|water gallery|pump galler|submerged|cistern|lower service passage/i,'wet'],
  [/lined|padded|alcove$|recording booth|duplicate desk|staff passage/i,'soft'],
  [/listening booth|listening post|cart workshop|archive|main hall|registry$|ledger|practice room|lesson|correction office|records station|winch/i,'wood'],
  [/works passage|courtyard|maintenance spur/i,'grit'],
];
const EXACT_FLOORS={'Stone archive':'stone','Records alcove':'wood','Old sleeping alcove':'grit','Carved screen alcove':'wood','Maintenance room':'metal'};
const floorOf=z=>z?.surface||EXACT_FLOORS[z?.name]||FLOORS.find(([r])=>r.test(z?.name||''))?.[1]||'stone';
let lastStepTake=0;
function footstep(side,{surface='stone',g=1,wet=.2,rate=1,turn=false}={}){
  if(!turn)lastStepTake=(lastStepTake+1+Math.floor(rnd(0,4)))%5; // any take but the last one
  const n='st_'+surface+(turn?'_turn'+Math.floor(rnd(0,2)):lastStepTake);S.steps=(S.steps||0)+1;
  const at={fix:true,mode:'poi',x:side*.36,y:-1.05,z:-.20,wet:Math.min(.55,wet*.8),ref:3},level=g*STEP_LEVEL*(SURFACE_LIFT[surface]||1)*(turn?1.4:1)*rnd(.88,1.10)*(1-.36*PB.focus);
  // A splash beside running water is noise inside noise. The heel finding stone under it is not.
  if(surface==='wet'&&!turn)fx('st_stone'+Math.floor(rnd(0,5)),{...at,g:level*.62,rate:rnd(.90,.98)});
  return fx(n,{...at,g:level,rate:clamp(rate,.92,1.08)*rnd(.97,1.03)});
}
const STEP_LEVEL=1.25;
// Measured in full recordings: these floors sit in the same band as water and crowds, so they need more to be heard.
const SURFACE_LIFT={wet:1.5,soft:1.5,grit:1.25};
/* A few steps the story takes for you, so moving on is heard rather than announced.
   beside: someone walking with you, a little out of time and off to one side. */
async function strides(n,{surface='stone',every=.50,g=.95,wet=.2,beside=null}={}){
  for(let i=0;i<n;i++){
    footstep(i%2?1:-1,{surface,g:g*(1-.18*(i===n-1)),wet});
    if(beside)wait(every*rnd(.36,.48)).then(()=>fx('st_'+surface+Math.floor(rnd(0,5)),{fix:true,mode:'poi',y:-1.05,ref:3,g:.62*g,wet,rate:rnd(.88,.95),...beside}),()=>{});
    await wait(every*rnd(.94,1.06));
  }
}
function navigateMap(map,{free=()=>true,speed=3,stepGain=.48,onZone=()=>{},wall=()=>{}}={}) {
  let foot=0, st=0, bump=0, was=null, pendingZone=null, zoneAt=0, zoom=false, turned=0, walking=false;const loud=Math.sqrt(stepGain/.48);
  const stop=tick((dt,t)=>{
    if(!free()||S.mode!=='walk'){PB.zoomOn=false;return;}
    const z=!!held.Z; if(z!==zoom){zoom=z;me_(z?'zin':'zout',.16);}PB.zoomOn=z;
    const turn=(held.R?1:0)-(held.L?1:0);me.h+=turn*dt*(z?1.1:1.75);
    const floor=map.zone(me.x,me.z);
    // Turning on the spot scuffs: the only proof, with no picture, that the body moved.
    if(turn&&!held.F&&!z){turned+=dt;if(turned>.24){turned=-.26;foot^=1;footstep(turn,{surface:floorOf(floor),g:.85*loud,wet:floor?.stepWet??.2,turn:true});}}else if(!turn)turned=.12;
    const here=map.zone(me.x,me.z);if(here!==pendingZone){pendingZone=here;zoneAt=t;}if(here!==was&&(!was||t-zoneAt>.13)){was=here;onZone(here);}
    if(!held.F||z){if(walking){walking=false;foot^=1;footstep(foot?1:-1,{surface:floorOf(floor),g:.5*loud,wet:floor?.stepWet??.2});}st=0;return;}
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
    if(moved){walking=true;st-=dt;if(st<=0){
      const gait=here?.stepInterval??clamp(.43/Math.sqrt(here?.rate??1),.35,.53);
      st=gait*rnd(.95,1.06);foot^=1;
      footstep(foot?1:-1,{surface:floorOf(here),g:loud,wet:here?.stepWet??.28,rate:here?.rate??1});
    }}
  });
  return stop;
}
/* The same actual sound travels through the wall and the visible exit.
   Guide level crossfades apparent paths without rewriting the physical
   object's gain, restarting its material rhythm or inventing new attacks. */
function routeCue(map,goal,source,extra={}) {
  let proxy=null,next=0,closed=false;
  const name=extra.name||source?.n||'fountain';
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
SC.push({ name:'District Five',need:()=>[...V(/^m/,/^h[lrbf]$/,'pz','x','navmarket','lw_intro','lw_sellerCall','lw_helpChoice','lw_coinhunt','lw_return','lw_reward','lw_courierChoice','lw_useClue','lw_tail','lw_wait','lw_password','lw_archive','lw_crowd1','lw_crowd2','lw_crowdHelp','lw_crowdBroke','lw_archiveCall','lw_archiveStory','lw_nearPerson','lw_courierNear','lw_courierEscape','lw_courierOffer','nm_mid_seller_return',/^dm_market_/,/^nm_market_/,/^nm_post_/,/^nm_memorial(?:_|$)/,/^n3m_(?:archive|works)_/,'n4m_tape_near', 'dr_market_gate'),'market','cab','fountain','fire','zin','zout','ok','no','good','bump','door','doorc','creak','coins','step0','step1','step2','step3','step4','bell0','mbox','siren','cloth',...V('pm','pt','x1'),'tapeon','tapehiss','lw_market','lw_market_rustle','lw_cart','lw_creak','lw_vault','lw_throw','chain','clunk','drip0','bell1','bell2','wind','ns3_shutter_slide','ns3_brass_key'],async go(){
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
    {test:(x,z)=>z<-31,name:'Workers’ memorial',room:[1.6,.59,3000,.034],rate:.88,stepWet:.48},
    {test:(x,z)=>x<-17&&z>-6,name:'Disused listening post',room:[.36,.23,2050,.015],rate:1.08,stepWet:.32},
    {test:(x,z)=>x>19,name:'Cart workshop',room:[.72,.48,2700,.020],rate:1.06,stepWet:.46},
    {test:(x,z)=>x<-16,name:'Forgotten archive',room:[2.0,.63,2200,.042],rate:.8,stepWet:.85},
    {test:(x,z)=>z<-19,name:'Courtyard',room:[1.35,.34,3300,.032],rate:.92,stepWet:.58},
    {test:(x,z)=>z<-5,name:'Covered passage',room:[.86,.45,2700,.024],rate:1.05,stepWet:.66},
    {test:()=>true,name:'Market square',room:[.55,.16,4800,.014],stepWet:.12}
  ];const map=acousticMap(streetRects,streetZones);PB.map=map;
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
    Object.assign(map,acousticMap([...streetRects,[-25,-20,-32,-16],[-25,-14,-35,-29],[-32,-24,-28,-22]],streetZones));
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
  const memorialAir=play('wind',{...MEMORIAL,loop:true,g:.26,ref:4,wet:.52});
  const cab=play('cab',{...ARC,loop:true,mode:'poi',g:1.5,ref:5,wet:.3});
  const ftn=play('fountain',{...FTN,loop:true,mode:'poi',g:.75,ref:3.4});
  play('fire',{x:5,z:-3,loop:true,g:.52,ref:2});
  const stalls=[['mv1',-4.5,-2.5,2.5],['mv2',15,-5,6],['mv3',-10,-14,10],['mp',4,-25,13]].map(([id,x,z,t])=>({id,x,z,next:t+now(),near:false}));
  const publicNotices=['nm_market_notice','m1','nm_market_notice2','m1b'];
  let tan=now()+2.8,tn=0,quiet=false,free=true,cityT=now()+5,streetT=now()+3,cartT=now()+11,archiveT=now()+2,convoT=now()+2,sideEnabled=true,said={},invite=null,postAt=now()+2.5,memAt=now()+4.8,heardSatire=false;
  // Voices address passers-by when they walk past; background foley has its own world
  // position and moves independently. Foreground dialogue and zoom get priority.
  tick((dt,t)=>{
    if(noticeHushed&&!liveVoice(noticeVoice)){noticeHushed=false;mixCrowd();}
    if(quiet||PB.zoomOn||PB.focus>.15)return;
    // Side discoveries have distinct, locally audible signatures, never layered over foreground lines.
    if(world.worksOpen&&!world.worksKey&&t>worksAt){worksAt=t+rnd(2.8,4.1);if(rel(WORKS.x,WORKS.z).d<19)fx('ns3_brass_key',{...WORKS,g:.85,ref:5,wet:.36,rate:.90,mode:'poi'});}
    if(t>postAt&&!world.post){postAt=t+rnd(2.8,4.6);if(rel(POST.x,POST.z).d<17){play('chain',{...POST,g:.65,ref:5,wet:.10,rate:1.32});world.events++;}}
    if(t>memAt&&!world.memorial){memAt=t+rnd(5.6,9.2);if(rel(MEMORIAL.x,MEMORIAL.z).d<18){play('bell2',{...MEMORIAL,y:2.1,g:.58,ref:5,wet:.78,rate:1.23});world.events++;}}
    const voices=()=>[...PB.srcs].some(v=>/^v_/.test(v.n)&&v.g&&!v.dead&&!v.stopping);
    const tracking=world.phase==='tail'||world.phase==='courier-listen'||world.phase==='fountain'||world.area==='Covered works passage';
    if(t>tan&&!tracking&&!voices()){const id=publicNotices[tn++%publicNotices.length],v=play('v_'+id,{...HOME.tan,voiceLane:'ambient'});world.propaganda++;noticeVoice=v;noticeHushed=true;world.noticeHushCount=(world.noticeHushCount||0)+1;mixCrowd();tan=t+v.dur+rnd(27,42);}
    for(const s of stalls){const d=rel(s.x,s.z).d;
      if(d<5&&!s.near&&map.sight(me,s)){s.near=true;s.next=t+.1;}
      if(d>7)s.near=false;
      if(t>s.next&&!tracking&&!voices()){const v=play('v_'+s.id,{voiceLane:'ambient',x:s.x,z:s.z,g:s.near?1.10:.63,ref:3,wet:.25});s.next=t+v.dur+rnd(s.near?10:20,s.near?17:32);}
    }
    if(t>cityT){cityT=t+rnd(14,25);play('siren',{x:-13,z:-24,y:7,g:.18,ref:5,wet:.9});world.events++;}
    if(t>streetT){streetT=t+rnd(2.8,5.4);const x=me.x+rnd(-4,4),z=me.z+rnd(-4,4);if(map.inside(x,z))play('lw_market_rustle',{x,z,g:.37,ref:2,wet:.18,rate:rnd(.88,1.12)});}
    if(t>cartT){cartT=t+rnd(13,24);const start={x:11,z:-1},end={x:16,z:-1},v=play('lw_cart',{...start,g:.48,ref:4,wet:.25});const a=t;const stop=tick((dd,tt)=>{const k=clamp((tt-a)/2.8,0,1);v.x=start.x+(end.x-start.x)*k;if(k===1)stop();});world.events++;}
    if(t>archiveT&&!world.archive){archiveT=t+rnd(13,22);play('lw_creak',{...ARCHIVE,y:1.5,g:.72,ref:5,wet:.67});if(rel(ARCHIVE.x,ARCHIVE.z).d<8&&!tracking&&!voices())play('v_lw_archiveCall',{voiceLane:'ambient',...ARCHIVE,g:1.05,ref:6,wet:.35});}
    const corners=[{x:-3,z:-1},{x:14,z:-5},{x:-9,z:-22}];
    const nearby=corners.find(a=>rel(a.x,a.z).d<4.8&&map.sight(me,a));
    if(nearby&&t>convoT&&!voices()&&world.phase==='explore'){
      convoT=t+rnd(18,31);world.conversations++;
      const key=world.aid?'lw_crowdHelp':!heardSatire?'nm_market_passer':world.conversations%3===0?'lw_crowdBroke':'lw_crowd1';
      if(key==='nm_market_passer')heardSatire=true;
      const v=play('v_'+key,{voiceLane:'ambient',...nearby,g:.96,ref:3.5,wet:.26});
      const reply=key==='nm_market_passer'?'nm_market_passer_reply':key==='lw_crowd1'?'lw_crowd2':null;
      if(reply)wait(v.dur+(key==='nm_market_passer'?.09:.24)).then(()=>{
        if(!quiet&&!PB.zoomOn&&PB.focus<.25&&!voices()&&rel(nearby.x,nearby.z).d<8)play('v_'+reply,{voiceLane:'ambient',x:nearby.x+(key==='nm_market_passer'?0:.8),z:nearby.z-(key==='nm_market_passer'?0:.4),g:.98,ref:3.5,wet:.26});
      },()=>{});
    }
  });
  await wait(.85);await say('nm_market_arrival',null,{gap:.08});await say('lw_intro',null,{gap:.03});
  // Every passer-by, stall and loudspeaker came due while Finn was talking. Give the square
  // back to its own sound first, then let one voice at a time find the listener.
  {const t=now();tan=t+10;convoT=t+6;archiveT=t+4;postAt=t+3.2;memAt=t+5.5;stalls.forEach((s,i)=>{s.next=t+3.5+i*8;s.near=false;});}
  const movement=navigateMap(map,{free:()=>free,speed:3.55,onZone:z=>{if(!z)return;S.area=z.name;world.area=z.name;PB.setRoom(...z.room);marketBase=z.name==='Market square'?.59:z.name==='Covered passage'?.29:['Forgotten archive','Disused listening post','Workers’ memorial','Covered works passage'].includes(z.name)?.10:.45;mixCrowd();if(z.name==='Covered works passage')world.worksVisited=true;}});
  const stopOlderVoice=()=>{for(const v of PB.srcs)if(/^v_/.test(v.n)&&!v.dead&&!v.stopping)v.stop(.08);PB.focusEnd=Math.min(PB.focusEnd,now()+.08);};
  const talk=on=>{free=!on;quiet=on;if(on){mode('none');stopOlderVoice();}PB.duck(on?.42:1,.4);};
  const branch=async(a,b,kind)=>{S.choiceKind=kind;const r=await choose(a,b);S.choiceKind=null;return r;};
  const box=store.get('tapes',[]).includes(1)?null:play('mbox',{x:2,z:-16,loop:true,mode:'poi',g:1,ref:2.2,wet:.15});
  S.side=box;
  tick(()=>{
    S.surveyLandmarks=free&&S.mode==='walk'&&sideEnabled&&!S.goal?.listen?surveyLandmarks:[];
    if(!free||S.mode!=='walk')return;
    world.tapeReady=false;
    if(sideEnabled&&box&&S.side){const d=rel(box.x,box.z).d;S.sideNav=map.route(box);
      if(d<6&&!said.box&&PB.focus<.14){const v=bark('pm');if(v.dur>0)said.box=true;}
      world.tapeReady=d<1.85&&map.sight(me,box);
      if(world.tapeReady&&!said.tapeReady&&PB.focus<.14&&!PB.zoomOn){const v=bark('n4m_tape_near');if(v.dur>0)said.tapeReady=true;}
      if(!world.tapeReady)said.tapeReady=false;
    }
    if(!sideEnabled){world.near=null;return;}
    const seller=rel(STALL.x,STALL.z).d,archive=rel(ARCHIVE.x,ARCHIVE.z).d,post=rel(POST.x,POST.z).d,mem=rel(MEMORIAL.x,MEMORIAL.z).d;
    const works=rel(WORKS.x,WORKS.z).d;
    world.near=(world.worksOpen&&!world.worksKey&&works<3.1&&map.sight(me,WORKS))?'works':(!world.aid&&seller<4.5&&map.sight(me,STALL))?'seller':(!world.archive&&archive<3.8&&map.sight(me,ARCHIVE))?'archive':(!world.post&&post<4.3&&map.sight(me,POST))?'post':(!world.memorial&&mem<4.3&&map.sight(me,MEMORIAL))?'memorial':null;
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
  async function reach(goal,r,{src=null,side=true,beacon=null}={}){
    const oldAid=S.aid;sideEnabled=side;let best=99,last=now(),attempt=0;
    while(true){
      if(goal===ARC)setConfirmGoal(goal,r,'dr_market_gate');else S.goal=goal;S.surveyLandmarks=side?surveyLandmarks:[];mode('walk');const endCue=routeCue(map,goal,src|| (goal===ARC?cab:goal===FTN?ftn:null),beacon?{name:beacon}:{});let reason;
      try{reason=await until(()=>{
        if(goal===ARC?confirmArrival(goal,r,map,'dr_market_gate'):rel(goal.x,goal.z).d<r&&(goal!==FTN||map.sight(me,{x:FTN.x-1.5,z:FTN.z-2.2})))return 'arrived';
        if(take('I')&&side){if(world.tapeReady)return 'tape';if(world.near)return world.near;}
        const p=rel(map.route(goal).x,map.route(goal).z),d=rel(goal.x,goal.z).d;
        if(d<best-1.1){best=d;last=now();}
        if(now()-last>8&&!PB.zoomOn&&PB.focus<.15){last=now();best=d;if(attempt===0&&oldAid==='nm_market_arrival'&&!said.turn){said.turn=true;attempt++;bark('m2');}else if(attempt++===1&&!said.z){said.z=true;bark('m2b');}else bark(Math.abs(p.a)<.4?'hf':Math.abs(p.a)>2.3?'hb':p.a<0?'hl':'hr');}
        return false;
      });}finally{endCue();}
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
          fx('bell1',{...where,y:1.5,g:.57,ref:5,wet:.8});await wait(.58);
          await say('nm_memorial',{...where,g:1.35,ref:6,wet:.18},{gap:.26});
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
        talk(true);await say('lw_archiveStory',{...ARCHIVE,ref:4});fx('lw_creak',{...ARCHIVE,g:.7,wet:.8});await wait(.45);
        world.archive=world.archiveKnown=true;store.set('epic.market.archive',true);
        if(!world.discoveries.includes('market-archive'))world.discoveries.push('market-archive');
        const stories=store.get('stories',[]);if(!stories.includes('archive'))store.set('stories',[...stories,'archive']);
        const journal=store.get('discoveries',[]);if(!journal.some(v=>v.id==='market-archive'))store.set('discoveries',[...journal,{id:'market-archive',title:'The forgotten archive',line:'lw_archiveStory'}]);
        await say('n3m_archive_shutter',{...ARCHIVE,g:1.45,ref:5,wet:.3},{gap:.10});const shutter=fx('ns3_shutter_slide',{x:-22,z:-17,g:.85,ref:4,wet:.52});await wait(Math.min(1.6,shutter.dur+.05));openWorks();
        me_('good',.25);talk(false);
      }
      sideEnabled=side;S.aid=oldAid;best=99;last=now();
    }
  }
  async function helpSeller(){
    // The seller asks once. If they are still asking, let them finish; if the player heard it all, go straight to the choice.
    let heard=invite&&invite.dur>0&&invite.g>0;
    if(heard&&!invite.dead){free=false;quiet=true;mode('none');await until(()=>invite.dead||invite.stopping,invite.dur+.5);heard=invite.g>0;}
    invite=null;talk(true);S.aid='lw_helpChoice';if(!heard)await say('lw_sellerCall',{fix:true,x:.5,z:-1,g:1.1});await say('lw_helpChoice',{},{skip:false});
    const choice=await branch('Help the seller','Keep exploring','seller');
    if(choice==='R'){talk(false);return;}
    await say('lw_coinhunt',{fix:true,x:.3,z:-1,g:1.15});talk(false);world.phase='coins';S.aid='lw_coinhunt';
    const cart=play('lw_cart',{...COINS,loop:true,mode:'poi',g:.70,ref:5,wet:.2});
    const roll=tick((dt,t)=>{if(S.mode==='walk'&&t>(world.coinAt||0)){world.coinAt=t+2.2;fx('coins',{...COINS,g:1.1,ref:4,mode:'poi'});}});
    await reach(COINS,1.9,{src:cart,side:false,beacon:'lw_cart'});roll();cart.stop(.15);me_('coins',.7);talk(true);await say('nm_mid_seller_return');talk(false);
    world.phase='return-coins';S.aid='nm_mid_seller_return';let callAt=now()+4;
    // The seller asked for the lost coins already; now the sound of their stall
    // is the beacon, so avoid replaying the old request after the coins are found.
    const voice=tick((dt,t)=>{if(t>callAt&&PB.focus<.15){callAt=t+rnd(5.0,7.0);play('coins',{...STALL,g:1.05,ref:5,mode:'poi'});}});
    await reach(STALL,2.1,{side:false,beacon:'coins'});voice();talk(true);await say('lw_reward',{fix:true,x:.3,z:-1.2,g:1.15});world.aid=true;store.set('marketAid',true);store.set('stories',[...new Set([...store.get('stories',[]),'seller'])]);me_('good',.3);talk(false);
    world.phase='explore';
  }
  async function fountain(){
    world.route='fountain';world.phase='fountain';S.aid='mb4';cab.fade(.55);ftn.fade(1.5);await reach(FTN,3.5);
    talk(true);ftn.fade(.65,.25);await say('pz',null,{gap:.04});free=true;quiet=true;mode('walk');
    const lads={x:FTN.x-1.5,z:FTN.z-2.2},ids=['ml1','ml2','ml3','ml4'];let i=0,t0=now()+9;
    const audible=()=>rel(lads.x,lads.z).d<7&&map.sight(me,lads);
    S.goal={...lads,listen:true};S.aid='pz';S.sideNav=null;const mur=play('lw_market',{...lads,loop:true,mode:'poi',g:.27,ref:3.6,rate:.89});
    const route=routeCue(map,lads,mur,{name:'lw_market',loop:true,rate:.89});let active=null,repeatPhrase=false;
    S.replayAction=()=>{if(active){repeatPhrase=true;clearInput();}else bark(listenDirection(lads,audible));};
    try{await wait(.18);
      while(i<4){await until(()=>{const p=rel(lads.x,lads.z);if(now()>t0){t0=now()+7;bark(listenDirection(lads,audible));}return held.Z&&Math.abs(p.a)<.42&&audible();});
        stopOlderVoice();mur.g=0;active=play('v_'+ids[i],{...lads,x:lads.x+(i%2)*.8,mode:'poi',g:1.4,ref:5,wet:.1});PB.focusEnd=now()+active.dur;caption(ids[i]);const end=now()+active.dur+.12;
        const lost=await until(()=>repeatPhrase||!held.Z||Math.abs(rel(lads.x,lads.z).a)>.6||!audible()?'lost':now()>end);
        uncap(ids[i]);if(lost==='lost'){active.stop(.06);syncSpeechFocus();mur.g=.27;t0=now()+6;}else{if(ids[i]==='ml2')PB.caseNotes?.record('ml2','ml2',S.scene,S.practice);i++;mur.g=.27;}
        if(repeatPhrase){repeatPhrase=false;clearInput();}active=null;
      }
    }finally{route();S.replayAction=null;active?.stop(.06);mur.stop();}ftn.fade(.5);me_('good',.2);
  }
  async function courier(){
    world.route='courier';world.phase='tail';S.aid='lw_tail';talk(true);await say('lw_tail');await say('lw_courierEscape');talk(false);mode('walk');sideEnabled=false;
    const c={x:14,z:-22},way=[{x:14,z:-18},{x:14,z:-10},{x:14,z:-1},{x:8,z:0},{x:3,z:0}];
    let wi=0,keyAt=0,stepAt=0,waitAt=0,stopped=false,waitStart=0,closeUntil=0,closeCooldown=0;world.courier.state='moving';
    S.goal=c;const off=tick((dt,t)=>{
      if(!free||S.mode!=='walk')return;const d=rel(c.x,c.z).d;stopped=d>8.5||!map.sight(me,c)&&d>4.5;
      if(!stopped&&wi<way.length&&d<1.15&&t>closeCooldown){closeCooldown=t+9;closeUntil=t+1.25;world.courier.close=(world.courier.close||0)+1;play('v_lw_courierNear',{...c,g:1.1,ref:3,mode:'poi'});}
      if(stopped){if(!waitStart){waitStart=t;world.courier.waits++;}world.courier.state='waiting';if(t>waitAt){waitAt=t+11;play('v_lw_wait',{voiceLane:'ambient',...c,g:.85,ref:5,mode:'poi'});}}
      else if(t<closeUntil){world.courier.state='making-space';}
      else{waitStart=0;world.courier.state='moving';if(wi<way.length){const g=way[wi],dx=g.x-c.x,dz=g.z-c.z,dist=Math.hypot(dx,dz);if(dist<.15)wi++;else{const k=Math.min(dist,dt*1.9)/dist;c.x+=dx*k;c.z+=dz*k;} }}
      S.goal=c;const portal=map.route(c);S.nav={...portal,final:{...c}};world.courier.position={...c};world.courier.waypoint=wi;
      if(t>keyAt){keyAt=t+(stopped?.8:1.05);if(map.sight(me,c)){world.courier.portal=false;play('coins',{...c,g:1.2,ref:5,mode:'poi',wet:.16});}else{world.courier.portal=true;play('coins',{...portal,g:.84,ref:5,mode:'poi',skipMap:true,wet:.25});}}
      if(t>stepAt&&!stopped&&wi<way.length){stepAt=t+.52;play('lw_market_rustle',{...c,g:.45,ref:3,wet:.15});}
    });
    while(true){
      const r=await until(()=>wi>=way.length&&rel(c.x,c.z).d<3.5&&map.sight(me,c)?'arrived':take('I')?'options':false);
      if(r==='arrived')break;
      talk(true);await say('lw_courierOffer',null,{skip:false});const choice=await branch('Keep following','Go to fountain','courier-switch');talk(false);mode('walk');
      if(choice==='R'){off();world.courier.state='abandoned';S.nav=null;sideEnabled=true;talk(true);await say('mb4');talk(false);await fountain();return;}
      S.aid='lw_tail';world.courier.state='moving';
    }
    off();world.courier.state='arrived';S.nav=null;sideEnabled=true;
    talk(true);await say('pz',null,{gap:.03});free=true;quiet=true;mode('walk');
    world.phase='courier-listen';S.goal={...c,listen:true};S.aid='pz';let next=now()+1.1,active=null,repeatPhrase=false;const audible=()=>rel(c.x,c.z).d<5.2&&map.sight(me,c);
    S.replayAction=()=>{if(active){repeatPhrase=true;clearInput();}else bark(listenDirection(c,audible));};
    try{while(true){await until(()=>{const p=rel(c.x,c.z);if(now()>next){next=now()+3;const portal=map.route(c),visible=map.sight(me,c);S.nav={...portal,final:{...c}};fx('coins',{...(visible?c:portal),g:visible?1.05:.82,ref:4,mode:'poi',skipMap:!visible});}return held.Z&&Math.abs(p.a)<.45&&audible();});
      stopOlderVoice();active=play('v_lw_password',{...c,g:1.6,ref:6,mode:'poi',wet:.1});caption('lw_password');PB.focusEnd=now()+active.dur;const end=now()+active.dur+.12;
      const lost=await until(()=>repeatPhrase||!held.Z||Math.abs(rel(c.x,c.z).a)>.68||!audible()?'lost':now()>=end);uncap('lw_password');
      if(lost==='lost'){active.stop(.06);syncSpeechFocus();if(repeatPhrase){repeatPhrase=false;clearInput();}active=null;continue;}
      PB.caseNotes?.record('lw_password','lw_password',S.scene,S.practice);active=null;break;
    }}finally{S.replayAction=null;S.nav=null;active?.stop(.06);}me_('good',.2);
  }
  world.phase='explore';S.aid='nm_market_arrival';await reach(ARC,2.6);
  talk(true);const v=S.saved?'s':'l',D={fix:true,x:.2,z:-1.6,g:1.2};cab.fade(.5);await say('nm_market_door',D,{gap:.05});await say('mb2'+v,null,{gap:.08});await say('mb3'+v,D,{gap:.17});
  let route=null;
  if(world.aid){await say('lw_useClue',null,{skip:false});if(await branch('Use seller’s password','Investigate another route','use-clue')==='L')route='seller';}
  if(!route){await say('lw_courierChoice',null,{skip:false});route=(await branch('Fountain conversation','Follow courier','route'))==='L'?'fountain':'courier';}
  talk(false);if(route==='fountain'){talk(true);await say('mb4');talk(false);await fountain();}else if(route==='courier'){await courier();}else{world.route='seller';world.phase='seller-clue';}
  store.set('marketRoute',world.route);talk(true);await say('mb5');talk(false);S.aid='mb5';world.phase='return-arcade';cab.fade(1.6);await reach(ARC,2.6);
  talk(true);cab.fade(.4);S.aid='mb6';await say('mb6',D,{skip:false});S.choiceKind='password';mode('choice',['The night has ears','The night has knees']);me_('ok',.2);
  const p=await chosen();S.choiceKind=null;mode('none');me_('ok',.4);await wait(.4);S.knees=p.k==='R';await say(S.knees?'mb7':'nm_market_password',D,{gap:.08});
  world.phase='complete';S.surveyLandmarks=[];movement();fx('creak',{fix:true,x:0,z:-1.2,g:1});await wait(.6);fx('doorc',{fix:true,x:0,z:.8,g:1});silence(.5);PB.duck(1);PB.map=null;await wait(.6);
} });

// ------------------------------------------------------------------ 3. slater's arcade
SC.push({ name: "Slater's arcade", need: () => [...V(/^a(?!v_)/,/^dm_arcade_/,/^nm_arcade_/, 'n3m_arcade_latch', /^h[lrbf]$/,'da_near','nm_mid_arcade_left','dr_arcade_gate'), 'bar', 'cab', 'ball', 'ping', 'smack', 'win', 'point', 'lose', 'no', 'coins', 'applause', 'swing', 'good', 'woosh', ...V('x2'), 'tapeon','tapehiss','zin','zout','bump','ok','step0','step1','step2','step3','step4','chain','creak','doorc','lw_vault','clunk','lw_market','ep_archive_paper'], async go() {
  // Start outside the game room. An actual acoustic floor plan connects
  // a radio alcove and a training machine to Slater's main hall.
  PB.setRoom(.48,.29,4200,.018);put(0,2);
  const MAIN={x:0,z:-16},RADIO={x:-10,z:-7},TRAIN={x:10,z:-7};
  const map=acousticMap([[-4,4,-4,5],[-4,4,-12,-3],[-13,-3,-11,-4],[3,13,-11,-4],[-7,7,-20,-11]],[
    {test:(x,z)=>x<-4,name:'Receiver alcove',room:[.32,.20,2900,.012],stepWet:.24,rate:.85},
    {test:(x,z)=>x>4,name:'Machine workshop',room:[.8,.46,3000,.025],stepWet:.50,rate:1.03},
    {test:(x,z)=>z<-11,name:'Slater’s main hall',room:[.86,.38,4200,.026],stepWet:.45,rate:1},
    {test:()=>true,name:'Arcade entrance',room:[.48,.29,4200,.018],stepWet:.24,rate:.94}
  ]);PB.map=map;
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
  const sl={x:0,z:-3.2,g:1.35},aside={fix:true,x:.55,z:-.55,g:1.31,ref:2,wet:.03};
  let roomT=now()+3,radioT=now()+2,trainT=now()+2.9,free=false,exploring=true,announced={};
  const journal=(id,title,line)=>{if(world.discoveries.includes(id))return;world.discoveries.push(id);const j=store.get('discoveries',[]);if(!j.some(x=>x.id===id))store.set('discoveries',[...j,{id,title,line}]);};
  const mover=navigateMap(map,{free:()=>free,speed:3.3,onZone:z=>{S.area=world.area=z.name;PB.setRoom(...z.room);bar.fade(z.name==='Slater’s main hall'?.54:z.name==='Receiver alcove'?.06:.22,.35);patrons.fade(z.name==='Receiver alcove'?.04:.22,.3);}});
  tick((dt,t)=>{
    S.surveyLandmarks=exploring&&free&&S.mode==='walk'?surveyLandmarks:[];
    if(!exploring||!free||S.mode!=='walk')return;
    if(PB.focus<.14&&!PB.zoomOn){
      if(t>roomT){roomT=t+rnd(6,12);fx(pick(['coins','applause']),{x:rnd(-3,3),z:rnd(-17,-13),g:.17,ref:2.6,wet:.35});}
      if(!world.radio&&t>radioT){radioT=t+rnd(5,7);fx('chain',{...RADIO,g:.44,ref:4.2,wet:.15,rate:1.18});}
      if(!world.training&&t>trainT){trainT=t+rnd(3.2,4.6);fx('ping',{...TRAIN,g:.6,ref:4.2,wet:.22});}
    }
    const r=rel(RADIO.x,RADIO.z).d,e=rel(TRAIN.x,TRAIN.z).d;
    world.near=!world.radio&&r<3.2&&map.sight(me,RADIO)?'radio':!world.training&&e<3.2&&map.sight(me,TRAIN)?'training':null;
    if(world.near&&!announced[world.near]&&PB.focus<.15&&!PB.zoomOn){announced[world.near]=true;bark('da_near');}
  });
  S.replayAction=()=>{if(S.mode!=='walk')return;if(world.near){bark('da_near');return;}const p=map.route(MAIN),z=rel(p.x,p.z);bark(Math.abs(z.a)<.4?'hf':Math.abs(z.a)>2.3?'hb':z.a<0?'hl':'hr');};
  await wait(.37);fx('coins',{x:3,z:-15,g:.28,ref:4.5});await wait(.44);await say('nm_arcade_arrival',{fix:true,x:.35,z:-.9,g:1.2},{gap:.08});
  async function training(){
    const old={x:me.x,z:me.z,h:me.h},oldReplay=S.replayAction;let helpRequested=false;
    radio.fade(.04,.2);cab.fade(.08,.2);machine.stop(.12);bar.fade(.06,.25);patrons.fade(.025,.25);
    await say('dm_arcade_machine',{fix:true,x:.8,z:-1.1,g:1.35},{gap:.10});
    await say('dm_arcade_machine_reply',null,{gap:.06});
    PB.map=null;put(0,0);PB.setRoom(.62,.28,3800,.022);mode('pong');S.aid='dm_arcade_machine';world.phase='cabinet-practice';
    S.replayAction=()=>{if(S.mode==='pong')helpRequested=true;};
    const repeatPractice=async()=>{helpRequested=false;mode('none');await say('dm_arcade_machine',null,{gap:.035});mode('pong');};
    for(let attempt=0;attempt<2;){
      if(helpRequested)await repeatPractice();
      const side=attempt===0?1:-1,T=1.85*pace(),t0=now(),ball=play('ball',{x:0,z:-6,loop:true,mode:'poi',g:.95,ref:3,wet:.1,rate:.8});
      fx('smack',{x:0,z:-6,g:.8,mode:'poi'});ball.speed(1.65,T*.55);
      let rung=false;
      const o=tick((dt,t)=>{const k=Math.min(1,(t-t0)/T),dir=attempt?(k<.52?-side*k/ .52:-side+2*side*((k-.52)/.48)):side*k;ball.x=dir*1.3;ball.z=-6*(1-k);if(k>=1&&!rung){rung=true;fx('ping',{x:side*1.1,z:0,g:1.35,mode:'poi'});ball.g=.22;}});
      const res=await until(()=>{if(helpRequested)return 'repeat';const q=take('LR');if(q&&q.t>=t0+T-.25)return q;if(now()>t0+T+.7*soft())return 'late';return null;});o();ball.stop(.05);
      if(res==='repeat'){await repeatPractice();continue;}
      attempt++;
      if(res!=='late'&&(res.k==='L'?-1:1)===side){world.practiceHits++;fx('smack',{x:side*1.1,z:-.1,g:1.3,mode:'poi'});me_('good',.24);}
      else me_('lose',.37);
      await wait(.52);
    }
    mode('none');S.replayAction=oldReplay;put(old.x,old.z,old.h);PB.map=map;PB.setRoom(...map.zone(me.x,me.z).room);
    world.training=true;journal('arcade-training-cabinet','The old cabinet','dm_arcade_machine');
    radio.fade(.55,.3);cab.fade(1.6,.3);bar.fade(.22,.3);patrons.fade(.22,.3);world.phase='explore';
  }
  while(true){
    free=true;world.phase='explore';S.surveyLandmarks=surveyLandmarks;setConfirmGoal(MAIN,2.1,'dr_arcade_gate');S.aid='nm_arcade_arrival';mode('walk');
    const cue=routeCue(map,MAIN,cab);const reason=await until(()=>confirmArrival(MAIN,2.1,map,'dr_arcade_gate')?'arrived':take('I')&&world.near?world.near:false);cue();
    free=false;mode('none');for(const src of PB.srcs)if(src.n==='v_da_near'||(src.n==='ping'&&src.x===TRAIN.x&&src.z===TRAIN.z))src.stop(.08);
    if(reason==='arrived')break;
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
  put(0,0);PB.setRoom(.65,.27,4200,.015);bar.fade(.64,.35);cab.x=5;cab.z=3;cab.fade(.48,.3);patrons.x=-4;patrons.z=2;patrons.fade(.20,.25);world.phase='challenge';world.near=null;
  await say('nm_arcade_hello',{x:-2,z:-4,g:1.5},{gap:.03});fx('applause',{x:3,z:-2,g:.24});await wait(.22);
  await say(S.saved?'a2s':'nm_mid_arcade_left',sl,{gap:.10});await say('a3',null,{gap:.38});
  // He takes you out of the crowd's hearing before he answers.
  bar.fade(.34,.8);patrons.fade(.09,.8);await strides(4,{surface:'wood',beside:{x:-1.2,z:-1.1}});await wait(.25);
  // The showman's voice drops into a private aside. The actual game provides
  // cover for the dangerous knowledge he is about to give the player.
  cab.fade(.12,.18);bar.fade(.28,.24);patrons.fade(.06,.25);
  await say('nm_arcade_suspicion',aside,{gap:.24});await say('nm_arcade_cover',aside,{gap:.20});await strides(3,{surface:'wood',beside:{x:1.0,z:-1.4}});
  cab.fade(.44,.35);bar.fade(.58,.35);patrons.fade(.16,.23);
  await say('a4',sl,{gap:.05});fx('coins',{x:0,z:-2,g:.8});mode('pong');cab.x=0;cab.z=-7;cab.fade(.26,.2);bar.fade(.28,.2);patrons.fade(.07,.23);
  let you=0,him=0,T=1.75*pace(),n=0,curvedWarning=false,helpRequested=false;const N=5;S.aid='a4';
  S.replayAction=()=>{if(S.mode==='pong')helpRequested=true;};
  const repeatPong=async()=>{helpRequested=false;mode('none');await say('a4',sl,{gap:.035});mode('pong');};
  while (you < N && him < N) {
    // three returns wins the first point, two wins each one after
    let need_ = you ? 2 : 3, alive = true;
    while (need_ > 0 && alive) {
      if(helpRequested)await repeatPong();
      const side = Math.random() < .5 ? -1 : 1, curve = (you===4&&need_===2)||(you>=2&&Math.random()<.45), t0 = now(); presses = [];
      const tense=curve||you>=N-1||him>=N-1;world.rallyHush=tense;cab.fade(tense?.105:.26,.16);bar.fade(tense?.125:.28,.16);patrons.fade(tense?.026:.07,.16);
      const b = play('ball', { x: 0, z: -6, loop: true, mode: 'poi', g: .9, ref: 3, wet: .1, rate: .8 }); fx('smack', { x: 0, z: -6, g: .9, mode: 'poi' }); b.speed(1.7, T * .6);
      let rung = false;
      const off = tick((dt, t) => { const k = Math.min(1, (t - t0) / T), dir = curve ? (k < .5 ? -side * k * 2 : -side + 2 * side * Math.min(1, (k - .5) * 2.6)) : side * k; b.x = dir * 1.3; b.z = -6 * (1 - k); if (k >= 1 && !rung) { rung = true; fx('ping', { x: side * 1.1, z: 0, g: 1.3, mode: 'poi' }); b.g = .2; } });
      const at = t0 + T; let p=await until(()=>{if(helpRequested)return 'repeat';const q=take('LR'); if (q && q.t < at - .3) { fx('swing', { fix: true, x: q.k === 'L' ? -.8 : .8, z: -.3, g: .35 }); return null; } return q || (now() > at + .55 * soft() && 'late'); });
      off();b.stop(.04);if(p==='repeat'){await repeatPong();continue;}n++;world.coverExchanges=n;
      if (p !== 'late' && (p.k === 'L' ? -1 : 1) === side) {
        need_--; fx('smack', { x: side * 1.1, z: -.1, g: 1.4, mode: 'poi', rate: 1 + n * .012 });
        const r = play('ball', { x: side, z: 0, loop: true, mode: 'poi', g: .7, ref: 3, rate: 1.6 }), t1 = now(), R = T * .42; const o2 = tick((dt, t) => { const k = (t - t1) / R; r.x = side * (1 - k); r.z = -6 * k; });
        await wait(R); o2(); r.stop(.03);
      } else { alive = false; fx('swing', { fix: true, x: -side * .8, z: -.3, g: .5 }); fx('lose', { x: side * 1.4, z: .8, g: .6 }); }
    }
    if(alive){you++;me_('point',.28);T=Math.max(.85,T*.87);}
    else {him++;T=Math.min(1.75,T*1.12);}
    world.score={you,him};
    if(you>=N||him>=N)break;
    // A real point boundary buys the cover for a whispered clue. On other
    // points the room breathes: short feedback, a beat of silence, or a joke.
    if(you+him>=2&&!world.midClue){
      mode('none');cab.fade(.38,.24);bar.fade(.44,.24);patrons.fade(.15,.25);
      await say('nm_arcade_mid',aside,{gap:.10,skip:false});world.midClue=true;
      cab.fade(.26,.22);bar.fade(.28,.22);patrons.fade(.07,.22);mode('pong');await wait(.17);
    }
    if(you===2&&!curvedWarning){
      curvedWarning=true;mode('none');await say('as',sl,{gap:.06,skip:false});mode('pong');await wait(.11);
    }else if(alive&&you===4){mode('none');await say('dm_arcade_point',sl,{gap:.06,skip:false});mode('pong');}
    else if(alive&&you===1&&him===0){mode('none');await say('ag1',sl,{gap:.09,skip:false});mode('pong');}
    else if(!alive&&him%2===1){mode('none');await say(['ab1','ab2','ab3'][Math.min(2,(him-1)/2)],sl,{gap:.05,skip:false});mode('pong');}
    else await wait(alive?.13:.29);
  }
  mode('none');S.replayAction=null;world.phase='result';cab.fade(.44,.3);bar.fade(.65,.4);patrons.fade(.21,.3);me_(you>=N?'win':'lose',.4);fx('applause',{x:-2.5,z:-3,g:.8});await wait(.48);
  // Both possible results deliver the same essential lead, but the
  // earned response and optional perfect-match tape are genuinely different.
  cab.fade(.15,.25);bar.fade(.32,.28);patrons.fade(.07,.26);
  await say(you>=N?'nm_arcade_won':'nm_arcade_lost',aside,{gap:.16});store.set('slaterLead',true);
  if(store.get('epic.flood.docket',null)){fx('ep_archive_paper',{fix:true,x:.45,z:-.61,g:.43,wet:.05});await wait(.38);await say('nm_arcade_docket',aside,{gap:.15});world.docketRead=true;}
  if(you>=N&&him<=1&&!store.get('tapes',[]).includes(2)){await say('at',sl,{gap:.06});await tape(2);}
  await say('nm_arcade_vault',aside,{gap:.09});
  PB.duck(.25,.45);cab.fade(.08,.25);bar.fade(.12,.40);patrons.fade(.025,.25);await wait(.43);
  await say('a6',{fix:true,x:-.55,z:-.35,g:1},{gap:.19});me_('woosh',.43);silence(.6);PB.duck(1);await wait(.62);
} });

// ------------------------------------------------------------------ 4. the lantern house
const BOOTS = ['boot0', 'boot1', 'boot2', 'boot3', 'boot4'];
SC.push({ name: 'The Lantern House', need: () => ['v_n5m_lantern_help','ns3_screen_latch',...V(/^l(?!w_)/,/^dm_church_/,/^nm_church_/,/^n3m_church_/,/^h[lrbf]$/,'dr_lantern_gate','lw_churchIntro','lw_churchBonus','lw_churchEmpty','da_near'), ...BOOTS, 'lw_church','lw_creak','lw_throw','step0', 'step1', 'step2', 'step3', 'step4', 'nave', 'bell0', 'bell1', 'bell2', 'heart', 'baton', 'creak', 'doorc', 'chain', 'good', 'woosh','bump','zin','zout','ok','coins','lw_vault','wind','no','breath','clunk','ns3_brass_key','ns3_shutter_slide'], async go() {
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
  ];const entryMap=acousticMap(entryRects,entryZones);PB.map=entryMap;
  const world=S.world={part:'lantern-house',area:'Vestibule',phase:'vestibule',near:null,cache:false,chapel:false,chapelPealUsed:false,peals:0,discoveries:[],throws:0,ringing:false,distracted:false,guards:[],throwCount:0,heardCount:0,bonus:store.get('marketAid',false),serviceOpen:false,serviceUsed:false,serviceAttempts:0,serviceCueReady:false,hasKey:store.get('epic.market.worksKey',false),hasLatchIntel:store.get('epic.arcade.latchHeard',false)};
  const surveyLandmarks=[
    {id:'lantern-stair-cache',title:store.get('marketService',false)?'Service stair mentioned by receiver':'Something moving below a stair',...STAIR,get found(){return world.cache;}},
    {id:'lantern-chapel-confession',title:'A little bell off the entrance',...CHAPEL,get found(){return world.chapel;}}
  ];S.surveyLandmarks=[];
  const vestibuleBed=play('nave',{mode:'bed',loop:true,g:.12});
  const hum=play('lw_church',{...GATE,y:9,loop:true,mode:'poi',g:.91,ref:6,wet:.78});
  const stairAir=play('lw_vault',{...STAIR,loop:true,g:.42,ref:3.5,wet:.45,rate:.88});
  const chapelWind=play('wind',{...CHAPEL,loop:true,g:.3,ref:4,wet:.8,rate:.93});
  let free=false,entry=true,stairAt=now()+3,chapelAt=now()+6,gateAt=now()+1.4,landingAt=now()+2.1,said={};
  let landingAir=null;
  function openService(){
    if(world.serviceOpen)return;world.serviceOpen=true;
    Object.assign(entryMap,acousticMap([...entryRects,[-13,-8,-20,-8],[-15,-8,-26,-18]],entryZones));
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
      if(world.serviceOpen&&!world.serviceUsed&&t>landingAt){landingAt=t+rnd(3.2,5.5);if(rel(LANDING.x,LANDING.z).d<24)fx('chain',{...LANDING,g:.74,ref:5,wet:.4,rate:.84});}
      if(t>gateAt){gateAt=t+rnd(5.0,8.5);fx('bell0',{...GATE,y:8,g:.83,ref:6,wet:.7,rate:.85});}
      if(t>stairAt&&!world.cache){stairAt=t+rnd(4.2,7.6);fx('coins',{...STAIR,g:.61,ref:4,wet:.34});}
      if(t>chapelAt&&!world.chapel){chapelAt=t+rnd(8.0,12.1);fx('bell2',{...CHAPEL,y:2,g:.47,ref:4,wet:.8,rate:1.19});}
      if(world.near&&!said[world.near]){said[world.near]=true;bark('da_near');}
    }
  });
  S.replayAction=()=>{if(world.near){bark('da_near');return;}const p=entryMap.route(GATE),z=rel(p.x,p.z);bark(Math.abs(z.a)<.4?'hf':Math.abs(z.a)>2.3?'hb':z.a<0?'hl':'hr');};
  fx('creak',{x:0,z:1.5,g:.52,wet:.7});await wait(.56);fx('bell0',{...GATE,y:8,g:.48,ref:6,wet:.86,rate:.78});await wait(.98);
  await say('nm_church_entry',null,{gap:.14});
  function clearServiceSounds(){
    for(const src of PB.srcs)if(/^bell[012]$/.test(src.n)||src.n==='clunk'||src.n==='chain')src.stop(.08);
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
        const cover=fx('bell0',{...LANDING,y:7,g:1.04,ref:7,wet:.56,rate:.81,mode:'poi',invariant:true});
        // Exact invariant bell lasts 4.520229s at native rate. Reserve the
        // measured 1.55s shutter plus key lead and a frame/audio tail margin.
        const maskLimit=now()+cover.dur-(1.55+.26+.12);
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
      await say(line,null,{gap:.12});fx('coins',{fix:true,x:.35,z:-.45,g:.62,wet:.08});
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
  put(0,world.serviceUsed?-14.2:0);world.phase='threshold';world.near=null;S.area=world.area=world.serviceUsed?'Great nave':'Entrance gallery';
  PB.setRoom(4.2,.85,2600,.06);vestibuleBed.fade(.20,.45);play('lw_church',{x:4,z:-17,y:9,loop:true,g:.24,ref:9,wet:.9});play('lw_church',{x:-6,z:-43,y:7,loop:true,g:.19,ref:7,wet:.8,rate:.94});
  fx('chain',{x:0,z:-2,g:.52,wet:.53});await wait(.72);
  await say('nm_church_threshold',null,{gap:.11});await say('lw_churchIntro',null,{gap:.04});
  if(store.get('marketAid',false))await say('lw_churchBonus',null,{gap:.03});
  if(world.cache){me_('coins',.18);await say('nm_church_cache_payoff',null,{gap:.04});}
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
  const W=[{z:-11,x:-5,v:1.25,r:6},{z:-29,x:5,v:-1.4,r:6},{z:-47,x:7,v:1.1,r:8}].map(w=>({...w,baseZ:w.z,state:'patrol',target:null,until:0}));
  let ringing=false,loud=0,warned=false,caught=false,warnT=0,busy=false,throws=(store.get('marketAid',false)?3:2)+(world.cache?1:0),distraction=0,throwAt=0,creakAt=now()+5,firstThrow=true,suspectUntil=0,emptySpoken=false,helping=false;
  Object.assign(world,{area:world.serviceUsed?'Great nave':'Entrance gallery',phase:'patrol',throws,ringing:false,distracted:false,guards:[],throwCount:0,heardCount:0});
  const near=()=>W.reduce((a,b)=>Math.abs(a.z-me.z)<Math.abs(b.z-me.z)?a:b);
  let stepT=0,foot=0,check=world.serviceUsed?-14:0,beat=0;
  tick((dt,t)=>{
    world.ringing=ringing;world.distracted=t<distraction;world.throws=throws;world.guards=W.map(w=>({x:w.x,z:w.z,state:w.state}));
    for(const w of W){
      if(w.target&&t>=w.until){w.target=null;w.state='returning';}
      if(w.target){const dx=w.target.x-w.x,dz=w.target.z-w.z,d=Math.hypot(dx,dz);if(d>.2){const k=Math.min(d,dt*(w.state==='investigate'?2.9:2.2))/d;w.x+=dx*k;w.z+=dz*k;}}
      else if(w.state==='returning'){const dz=w.baseZ-w.z;if(Math.abs(dz)<.15){w.z=w.baseZ;w.state='patrol';}else w.z+=Math.sign(dz)*Math.min(Math.abs(dz),dt*1.6);}
      else{w.x+=w.v*dt;if(Math.abs(w.x)>w.r){w.v*=-1;w.x=Math.sign(w.x)*w.r;}}
      w.t=(w.t||0)-dt;if(w.t<=0){w.t=w.target?.43:.64;play(pick(BOOTS),{x:w.x,z:w.z,g:w.target?1.06:.80,ref:3.2,wet:.5,rate:w.target?1.05:.92});}
    }
    if(busy||helping)return;
    if(t>creakAt&&!ringing&&!world.distracted&&PB.focus<.15){creakAt=t+rnd(9,16);play('lw_creak',{x:me.x+pick([-5,5]),z:me.z-9,y:5,g:.25,ref:4,wet:.8});}
    const toss=take('LR');
    if(toss&&t>=throwAt){
      throwAt=t+.7;
      if(ringing){me_('no',.12);}
      else if(!throws){if(!emptySpoken&&PB.focus<.15){emptySpoken=true;bark('lw_churchEmpty');}else me_('no',.14);}
      else if(!ringing&&t>=distraction){throws--;world.throwCount++;world.throws=throws;distraction=t+4.4*soft();world.distracted=true;world.phase='distraction';const side=toss.k==='L'?-1:1,guard=near();const at={x:me.x+side*6,z:me.z-5};guard.target=at;guard.until=distraction+.3;guard.state='investigate';warned=false;loud=0;suspectUntil=0;
        fx('lw_throw',{...at,g:1.3,ref:6,wet:.55,mode:'poi'});me_('woosh',.18);
        if(firstThrow){firstThrow=false;me_('good',.14);}
      }
    }
    if(t>=distraction&&world.phase==='distraction')world.phase='patrol';
    if(warned&&t>suspectUntil&&!held.F){warned=false;loud=0;}

    if(held.F&&me.z>END){
      me.z=Math.max(END,me.z-2.65*dt); stepT-=dt;
      const j=sections.findLastIndex(v=>me.z<=v.z);
      if(j>=0&&j!==section){section=j;S.area=['Entrance gallery','Great nave','Side chapel','Stair gallery'][j];world.area=S.area; BELL=sections[j].bell; PB.setRoom(...sections[j].room); vestibuleBed.fade(j===1?.19:j===2?.10:.065,.6);fx('creak',{x:me.x,z:me.z-.9,g:.20,wet:.45});}
      const x=sections[section].x;me.x+=(x-me.x)*Math.min(1,dt*1.7);
      if (stepT <= 0) { stepT = .5; foot ^= 1; footstep(foot?1:-1,{surface:section===3?'wood':'stone',g:ringing||t<distraction?.62:1.25,wet:ringing?.15:.7,rate:sections[section].rate}); }
      if(!ringing&&t>=distraction){loud+=dt;if(loud>.42*soft()){loud=0;if(warned)caught=true;else{warned=true;warnT=t;suspectUntil=t+4.3*soft();world.heardCount++;const w=near();w.target={x:me.x,z:me.z};w.until=suspectUntil;w.state='suspicious';}}}
    } else { stepT = 0; loud = Math.max(0, loud - dt * .3); }
    if(!ringing){beat-=dt;if(beat<=0){beat=warned?rnd(.55,.84):rnd(1.65,2.9);me_('heart',warned?.23:.09);}}
    if(me.z<-14&&check===0)check=-14; if(me.z<-35&&check>-35)check=-35; if(me.z<-49&&check>-49)check=-49;
  });
  mode('nave');S.aid='n5m_lantern_help';let i=0,joked=false,chat=false;
  // Requested guidance never leaves Forward held or movement consuming a
  // dangerous quiet interval. The patrol/bells remain a continuing world.
  S.replayAction=()=>{
    if(S.mode!=='nave'||helping||busy||caught)return;
    helping=true;world.repeating=true;clearInput();const v=bark('n5m_lantern_help');
    wait(v.dur+.08).then(()=>{helping=false;world.repeating=false;if(S.world===world&&S.mode==='nave')clearInput();},()=>{helping=false;world.repeating=false;});
  };
  const done = () => me.z <= END;
  while (!done()) {
    // one peal: the last strike rings on for a moment, and that moment is the player's to judge
    const patterns=[[.92,.90,.94,.91],[.90,.91,.90,.94,.90],[.91,.90,.93],[.90,.91,.90,.92,.90],[.92,.91],[.93,.90,.91,.92],[.90,.91,.90,.92,.91]];
    const extra=world.chapel&&!world.chapelPealUsed&&i===2;
    const group=extra?[...patterns[i%patterns.length],.92,.90]:patterns[i%patterns.length],short=group.length===2,n=group.length;
    if(extra)world.chapelPealUsed=true;
    world.peals=i+1;world.pealStrikes=n;
    for(let k=0;k<n&&!done()&&!caught;k++){
      ringing=true;play('bell'+[0,1,2,1,0][k%5],{...BELL,g:k===0?1.3:1.15,ref:9,wet:.3});
      await until(()=>done()||caught,group[k]);
    }
    await until(()=>done()||caught,.42);if(done())break;
    // Release the ringing tail before calling the quiet interval; old place
    // bells cannot obscure the next patrol or falsely indicate safety.
    for(const src of PB.srcs)if(/^bell[012]$/.test(src.n))src.stop(.12);
    // Actual mechanical brake ends cover; wet room decay can outlast it.
    fx('ns3_screen_latch',{...BELL,g:1.65,ref:10,wet:.025,mode:'poi',priority:'critical',invariant:true});
    await until(()=>done()||caught,.23);if(done())break;ringing=false;loud=0;
    if (!caught) {
      const quietFor=[1.7,2.1,3.3,1.5,4.2,2.3,2.8][i%7];
      // One overheard exchange humanises the wardens; the remaining intervals
      // are carried by actual boots, room decay, and the player's held breath.
      if(i===1&&!chat){chat=true;for(const [id,w] of [['l3',0],['l4',1]]){if(caught)break;const v=bark(id,{x:w?W[0].x+1.5:W[0].x,z:W[0].z,wet:.22,g:2.0,ref:8});await until(()=>caught,v.dur+.10);}}
      else if(short&&!joked){joked=true;fx('chain',{...BELL,y:2.6,g:.18,ref:5,wet:.45});}
      if(i===2&&!world.chapel)fx('breath',{fix:true,x:.30,z:.1,g:.19,wet:.03});
      const w0=warned;await until(()=>caught||(warned&&!w0),quietFor);
      if (warned && !w0 && !caught) { const w = near(); const s = bark(pick(['lh1', 'lh2']), { x: w.x, z: w.z, g: 2.2, ref: 8, wet: .22 }); await until(() => caught, s.dur + 1.1); if (!caught) { const q = bark('lh3', { x: w.x, z: w.z, g: 2, ref: 8, wet: .22 }); await until(() => caught, q.dur + .2); } }
    }
    if (caught) {
      busy=true;S.falls++;mode('none');for(const src of PB.srcs)if(/^v_l[bh34-6]/.test(src.n)||/^bell[012]$/.test(src.n))src.stop(.08); const w = near(); w.v = 0; await say('lc', { x: w.x * .3, z: me.z - 2, g: 1.7 }, { skip: false }); fx('baton', { x: 0, z: me.z - 1, g: 1 }); fx('bump', { x: 0, z: me.z - .5, g: 1.2 }); me_('woosh', .5); await wait(1);
      me.z=check;section=Math.max(0,sections.findLastIndex(v=>me.z<=v.z));me.x=sections[section].x;BELL=sections[section].bell;PB.setRoom(...sections[section].room);W[0].v=1.25;W[1].v=-1.4;W[2].v=1.1;for(const w of W){w.target=null;w.z=w.baseZ;w.state='patrol';}distraction=0;throws=Math.max(throws,1);await say('lcr');caught=warned=false;loud=0;busy=false; mode('nave');
    }
    i++;
  }
  busy=true;ringing=false;world.phase='exit';S.replayAction=null;mode('none');for(const src of PB.srcs)if(/^bell[012]$/.test(src.n))src.stop(.16);await wait(.46);me_('good',.2);await say('nm_church_exit',null,{gap:.19});fx('doorc', { x: 0, z: me.z - 1, g: .8 }); await wait(.54);silence(.8);await wait(.52);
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
SC.push({ name: 'The crypt', need: () => [...V(/^u/, 'x3', 'pt', /^nu_c_/, /^n3u_c_/, /^h[lrbf]$/, 'dr_crypt_gate','da_near'), 'lw_crypt','lw_drip','lw_grit','lw_creak','lw_vault','ep_comms_static','ep_flood_amb','ep_waterpump','ep_valve_clunk','ep_platform_creak','ep_shutter','ns3_sluice_release','grind','husk', 'draft', 'drip0', 'drip1', 'slap0', 'slap1', 'slap2', 'trip', 'breath', 'heart', 'bump', 'bell1', 'whistle', 'doorc', 'creak', 'clunk', 'chain', 'woosh', 'tapeon', 'tapehiss', 'mbox', 'mride', 'good','no','ok','cloth','glass','zin','zout', 'step0', 'step1', 'step2', 'step3', 'step4'], async go() {
  // A saturated, suffocating lower world. The first sound is real water
  // just below the feet; no generic suspense score over the loss of contact.
  PB.setRoom(.84,.38,1650,.018);put(0,0);
  const cryptBed=play('lw_vault',{mode:'bed',loop:true,g:.095});
  const water=play('lw_crypt',{x:-1.6,z:-2.8,y:-1.15,loop:true,g:.34,ref:2.7,wet:.28});
  const world=S.world={part:'crypt-gallery',area:'Water gallery',phase:'arrival',near:null,discoveries:[],wrapped:false,bottle:false,bottleSpent:false,names:false,sluiceOpened:false,sluicePulls:0,sluiceLast:null,shortcutUsed:false,steps:0,leg:0,turn:0,huskOutcome:null};
  let wrapped=false,bottle=false,decoyPending=false;store.set('epic.crypt.drainOpened',false);store.set('epic.crypt.shortcutUsed',false);
  const mum={fix:true,x:-.32,z:.36,g:1.48,ref:2.4,wet:.035,mode:'poi'},K=soft();
  let nd=now()+.48,depth=0;const pools=[[-1.4,-2],[1.8,-6],[-1.2,-3],[2.5,-5]];
  tick((dt,t)=>{
    if(t<nd||world.phase==='search'||PB.focus>.17||['choice','escape-care','complete'].includes(world.phase))return;
    // A few close, almost tactile drips. Leave negative space around
    // breathing and wind; the running tunnel has its own rhythm.
    const drained=world.sluiceOpened&&!['chase','escape-care'].includes(world.phase);nd=t+(drained?rnd(4,9):rnd(2.1,5.9));if(world.phase==='chase'&&[...PB.srcs].some(s=>s.n==='draft'&&s.g>0&&!s.stopping))return;
    const q=pools[Math.min(3,depth)];fx(pick(['drip0','drip1','lw_drip','ns_pipe_drip']),{fix:true,x:q[0]+rnd(-.4,.4),z:q[1],y:rnd(-1.4,.7),g:rnd(.13,.25)*(drained?.48:1),wet:drained?.16:.37,rate:rnd(.93,1.12)});
  });
  // the player's feet
  let last = '', lastT = -9, down = 0, fast = 0, trips = 0, beat = 0;
  const W = { on: false, steps: 0, run: false, double: null, step: null };
  tick((dt, t) => {
    beat-=dt;if(W.on&&beat<=0){
      beat=W.run?rnd(.48,.72):rnd(2.8,6.2);
      if(world.phase!=='escape-care'&&!world.turn)me_('heart',W.run?.22:.07);
    }
    const p = W.on && take('LR'); if (!p || t < down) return;
    const gap = p.t - lastT, same = p.k === last && gap < .9; lastT = p.t; const side = p.k === 'L' ? -1 : 1;
    if (same) { last = ''; W.double && W.double(side); return; }
    last = p.k; fast = gap < .14 ? fast + 1 : 0;
    if (W.run && fast > 2) { fast = 0; trips++; down = t + .85; last = ''; me_('trip', .8); me_('breath', .4); if(trips%3===1&&!world.turn&&PB.focus<.1&&!([...PB.srcs].some(s=>s.n==='draft'&&s.g>0&&!s.stopping)))bark('u8b',{...mum,z:-.35,g:2.4}); return; }
    footstep(side,{surface:wrapped?'soft':world.sluiceOpened?'grit':'wet',g:W.run?1.25:.95,wet:W.run?.5:world.sluiceOpened?.22:.5}); if(W.steps%3===1)fx('lw_grit',{fix:true,x:side*.35,y:-1.3,z:-.2,g:W.run?.34:wrapped?.11:.23,wet:.35,rate:rnd(.92,1.1)});W.steps++;world.steps=W.steps;W.step&&W.step(gap);
  });
  // At first the radio is the only human sound. The crackling line cuts off;
  // Mother's close voice arrives from behind, then a real, quiet space opens.
  const radio=fx('ep_comms_static',{fix:true,x:.47,z:-.16,g:.22,ref:2,wet:.015});
  await wait(.34);radio.stop(.12);await say('nu_c_radio',null,{gap:.025});
  const drop=fx('ep_comms_static',{fix:true,x:.47,z:-.16,g:.15,ref:2,wet:.015});
  await wait(.31);drop.stop(.035);cryptBed.fade(.035,.22);water.fade(.22,.22);
  await wait(.94);await say('nu_c_mother',mum,{gap:.06});
  // A small, close wet movement tells the listener what their feet are in.
  fx('slap1',{fix:true,x:.20,z:-.25,y:-1.32,g:.30,ref:2,wet:.14,rate:.82});
  await wait(.39);await say('nu_c_warm',null,{gap:.14});
  // The upper gallery is a navigable loop, not a staging corridor: two side
  // rooms and a lower branch can be explored in any order, or ignored entirely.
  // Each discovery has a directional physical sound and a distinct purpose.
  const exit={x:0,z:-10.4},nodes=[
    {id:'crypt-shoes',title:'Quiet shoes',line:'nu_c_shoes',x:-11,z:.1,sound:'cloth',gain:.90,reward:'wrap'},
    {id:'crypt-names',title:'Names in the stone',line:'nu_c_names',x:12.1,z:-2.4,sound:'lw_grit',gain:.95,reward:'names'},
    {id:'crypt-bottle',title:'The marked bottle',line:'nu_c_bottle',x:9.4,z:-8.3,sound:'glass',gain:.83,reward:'bottle'},
    {id:'crypt-sluice',title:'The service sluice',line:'n3u_c_drain',x:-18.5,z:-2.4,sound:'ep_valve_clunk',gain:.88,reward:'sluice'}
  ];
  let galleries=makeCryptGallery(false);
  PB.map=galleries;S.surveyLandmarks=[{id:'crypt-stairs',title:'Draught towards the stairs',...exit},...nodes.map((n,i)=>({id:n.id,title:['Cloth rustle','Stone scratching','Glass rattle','Metal ratchet'][i],x:n.x,z:n.z,found:!!n.found}))];put(0,3);water.fix=false;water.x=-2.1;water.z=-4.5;water.g=.27;cryptBed.fade(.105,.45);
  // A genuinely different-sounding drainage pocket; the side rooms have
  // something to hear even before Interact. The draught remains the exit.
  const flood=play('ep_flood_amb',{x:8.8,z:-9.6,y:-1.2,loop:true,g:.29,ref:2.7,wet:.37});
  const alcove=play('lw_vault',{x:-11.5,z:1.4,loop:true,g:.105,ref:3,wet:.15,rate:.86});
  const servicePump=play('ep_waterpump',{x:-18.3,z:-2.7,loop:true,g:.32,ref:3.5,wet:.17,rate:.78});
  let wetStepAt=0;
  const wetSteps=tick((dt,t)=>{
    if(S.mode!=='walk'||!held.F||!free||t<wetStepAt||S.area!=='Abandoned drainage room')return;
    wetStepAt=t+rnd(.49,.77);fx('slap'+pick([0,1,2]),{fix:true,x:pick([-.25,.25]),z:-.2,y:-1.28,g:.19,ref:2.2,wet:.34,rate:.84});
  });
  let free=true;world.phase='search';const draught=play('draft',{...exit,loop:true,mode:'poi',g:.83,ref:4,wet:.23});
  let walk=null,endRoute=null;
  const attachGallery=()=>{
    walk?.();endRoute?.();PB.map=galleries;
    walk=navigateMap(galleries,{free:()=>free,speed:3.2,stepGain:.48,onZone:z=>{
      if(!z)return;S.area=world.area=z.name;PB.setRoom(...z.room);
      if(z.name==='Dry service conduit'&&world.sluiceOpened&&!world.shortcutUsed){
        world.shortcutUsed=true;store.set('epic.crypt.shortcutUsed',true);
        fx('ep_platform_creak',{x:me.x,z:me.z,mode:'poi',g:.33,wet:.07,ref:2.5});
      }
      cryptBed.fade(z.name==='Dry service conduit'?.026:z.name==='Old sleeping alcove'?.035:z.name==='Names gallery'?.07:.12,.42);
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
      if(t<n.next||(n.reward==='sluice'&&n.found))continue;const d=rel(n.x,n.z).d;if(d>18)continue;const gain=n.gain*(n.found?.38:1);
      n.next=t+rnd(d<6?3.7:5.3,d<6?6.2:9.5);nextObject=t+rnd(.85,1.6);
      // One source, never two simultaneous copies of an object. If
      // occluded, it radiates more softly at the doorway.
      if(galleries.sight(me,n))fx(n.sound,{x:n.x,z:n.z,g:gain,ref:3.2,wet:.27,mode:'poi',rate:rnd(.93,1.07)});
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
      await wait(.52);fx('lw_drip',{x:-18.3,z:-7.6,g:.54,ref:4,wet:.16,mode:'poi'});
      galleries=makeCryptGallery(true);attachGallery();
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
    fx(n.sound,{x:n.x,z:n.z,g:n.gain,ref:2.5,wet:.16,mode:'poi'});await wait(n.id==='crypt-bottle'?.28:.16);
    await say(n.line,null,{gap:.06});journal(n);
    if(n.reward==='wrap'){wrapped=world.wrapped=true;me_('cloth',.33);}
    else if(n.reward==='bottle'){bottle=world.bottle=true;fx('glass',{fix:true,x:.28,z:-.45,g:.18,ref:2,wet:.08});}
    else if(n.reward==='names'){world.names=true;store.set('epic.crypt.names',true);await wait(.37);await say('nu_c_names_mum',mum,{gap:.12});}
    me_('good',.19);
    free=true;draught.fade(.83,.28);mode('walk');
  }
  endRoute();walk();wetSteps();discoveryTick();draught.stop(.16);flood.stop(.35);alcove.stop(.35);servicePump.stop(.30);S.surveyLandmarks=null;S.replayAction=null;S.goal=null;S.nav=null;PB.map=null;world.near=null;world.part=null;world.phase='lesson';
  mode('none');put(0,0);water.fix=true;water.x=-2.2;water.z=-4;water.g=world.sluiceOpened?.12:.29;PB.setRoom(.78,.33,1650,.016);
  await say('nu_c_step',mum,{skip:false,gap:.06});S.aid='nu_c_step';mode('feet');W.on=true;W.steps=0;
  // The lesson waits for the player; no fixed-duration teleport.
  let reminder=now()+15;
  await until(()=>{if(W.steps>=5)return true;if(now()>reminder&&PB.focus<.1){reminder=now()+18;bark('nu_c_step',mum);}return false;});
  W.on=false;mode('none');
  // The stairwell opens into a vaulted cistern; water drips move overhead.
  depth=1;S.area=world.area='Cistern';world.phase='creep';water.x=-3;water.z=-3;water.g=world.sluiceOpened?.10:.25;PB.setRoom(2.0,.48,1750,.035);cryptBed.fade(.16,.5);
  fx('creak',{fix:true,x:.5,z:-2.2,g:.37,wet:.36});await wait(.61);

  // creeping past him
  W.on = false; mode('none'); const H = { x: 1.5, z: -7 }; let pos = 0, want = 0, stir = 0, woke = false, took = false, calm = 0, ease = 1, deaf = false;     // each time he wakes, his ears get a little duller
  const h = play('husk', { fix: true, ...H, g:1.45,ref:3.2,wet:.16,loop:true, mode: 'poi' });
  const box = store.get('tapes', []).includes(3) ? null : play('mbox', { fix: true, x: -1.6, z: -4.6, g: .5, loop: true, mode: 'poi', wet: .1 });
  tick(dt => { if (h.dead || W.run || world.phase !== 'creep') return; pos += clamp(want - pos, -dt * 2.4, dt * 2.4); h.z = H.z + pos; h.speed(stir ? 1.5 : 1, .1); if (box) box.z = -4.6 + pos; });
  // Let the husk breathe in the space before assigning action; the
  // recognition of another human matters more than another warning.
  await wait(.93);await say('nu_c_husk_pro',null,{gap:.16});
  await say('nu_c_husk_mum',mum,{skip:false,gap:.10});S.aid='nu_c_husk_mum';let next=now()+4.2;W.steps=0;
  W.step = gap => {
    want+=.85;
    if(stir&&!deaf&&now()<calm){
      // The abandoned bottle is a genuine one-use diversion, not journal
      // fluff. It buys a reset of this disturbance, not stealth immunity.
      if(bottle){bottle=world.bottle=false;world.bottleSpent=true;decoyPending=true;want=Math.max(0,want-.85);return;}
      woke=true;return;
    }
    if(stir&&now()>=calm){stir=0;h.g=1.45;}
    if (gap < cryptQuietLimit(wrapped,world.sluiceOpened,K,ease)) { stir = 1; calm = now() + 2.6 * K; h.g = 2.3; }
  };
  W.double = side => { if (side < 0 && box && !took && Math.abs(box.z) < 2.2) took = true; };
  mode('feet'); W.on = true; let near=false,praised=false,heardThirst=false;
  while (want < 11.5) {
    world.creepDistance=want;
    await until(() => woke||decoyPending||took===true||stir===1||now()>next || (box && !near && box.z > -2.2) || (!praised && want > 8.2) || want >= 11.5);
    if(decoyPending){
      decoyPending=false;W.on=false;mode('none');stir=0;h.x=-2.8;h.g=1.05;
      fx('glass',{fix:true,x:-2.7,z:h.z-1,g:1.08,ref:4,wet:.22});await wait(.18);
      fx('lw_grit',{fix:true,x:-3.1,z:h.z-1.4,g:.44,ref:3,wet:.18});await wait(.68);
      await say('nu_c_decoy',null,{gap:.07});h.x=H.x;h.g=1.45;lastT=-9;mode('feet');W.on=true;
    }else if(woke){ // he heard two loud steps: start the creep again
      S.falls++; W.on = false; mode('none'); h.x = 0; h.z = -.8; h.g = 2.4; me_('heart', .8); await say('uc', { fix: true, x: .3, z: -.4, g: 1.5 }, { skip: false }); me_('trip', .7); me_('woosh', .5); h.g = 0; await wait(.9);
      want = pos = 0; stir = 0; woke = false; ease += .22; Object.assign(h, { x: H.x, g: 1.7 }); await say('ux', mum); lastT = -9; mode('feet'); W.on = true;
    } else if (stir === 1) {
      stir=2;const startled=bark('uh2',{fix:true,x:h.x,z:h.z,g:1.5});
      if(!W.warned){
        // Don't punish someone for moving while Mother is still explaining
        // what the disturbance means. Let the husk's voice finish first.
        W.warned=true;deaf=true;W.on=false;mode('none');await wait(startled.dur+.12);
        await say('nu_c_stop',mum,{skip:false,gap:.13});deaf=false;calm=now()+1.15*K;lastT=-9;mode('feet');W.on=true;
      }
      await until(()=>woke||decoyPending||now()>calm);if(!woke&&!decoyPending){stir=0;h.g=1.45;}
    }
    else if (took === true) { took = 'done'; W.on = false; mode('none'); box.stop(.1); await tape(3); mode('feet'); W.on = true; lastT = -9; }
    else if (box && !near && box.z > -2.2) { near = true; next = now() + 8; W.on=false;mode('none');await say('u4b',null,{gap:.04});await say('u4c',mum,{gap:.08});mode('feet');W.on=true;lastT=-9; }
    else if(!praised&&want>8.2){praised=true;if(PB.focus<.1&&now()-lastT>.34)bark('u6',mum);}
    else if(now()>next){
      next=now()+rnd(6.5,11);
      // At most one fragment from the husk between movement phases.
      // Breathing remains the dependable signal; don't make a voice metronome.
      if(!heardThirst&&PB.focus<.1&&now()-lastT>.42&&Math.abs(h.z)>1.5){heardThirst=true;bark('uh1',{fix:true,x:h.x,z:h.z,g:1.06,wet:.12});}
    }
  }
  W.on=false;mode('none');world.phase='reveal';box&&box.stop(.4);for(const v of PB.srcs)if(/^v_(u6|uh[123])$/.test(v.n))v.stop(.13);cryptBed.fade(.02,.30);water.fade(.08,.35);h.g=.78;await wait(.48);await say('nu_c_after_creep',null,{gap:.16});await wait(.45);
  const warning=play('whistle',{fix:true,x:0,y:5,z:4,g:.8,ref:4,wet:1.2});await wait(.72);warning.stop(.23);h.speed(1.9,.2);h.g=2.6;await wait(.24);await say('u7', { fix: true, x: .8, z: 4, g: 2 }, { skip: false });

  // the run: he is behind, and the way out is wherever the draught comes from
  const near_={...mum,x:-.32,z:-.28,g:1.85},mus=play('mride',{mode:'music',loop:true,g:.035,sync:true});S.aid='nu_c_run';
  let gap = 6, turn = 0, leg = 0, sway = 0, slapT = 0, tries = 0, dr = null, hold = 0; const LEG=[18,9,15,8,12],sides=[pick([-1,1])]; sides.push(-sides[0],pick([-1,1]),-sides[0]);
  const reset = () => {W.run=true;world.phase='chase';world.leg=0;world.turn=0;depth=1;S.area=world.area='Cistern';PB.setRoom(2,.42,1800,.03);gap = 6; leg = 0; W.steps = 0; turn = 0; last = ''; fast = 0; };
  W.step = () => { if (turn) { W.steps--; hold++; if (hold > 1) { me_('bump', .5); down = now() + .25; hold = 0; } } else {gap=Math.min(Math.max(7,gap),gap+.92);} };
  W.double = side => {
    if (!turn && !dr) return; if (!turn) return;
    if (side === turn) { me_('woosh', .3); sway = -side * 3; gap += 1.2; turn = 0; hold = 0; leg++;W.steps=0;depth=Math.min(3,leg+1);S.area=world.area=['Cistern','Narrow passage','Flooded chamber','Ventilation passage','Exit passage'][leg];world.leg=leg;world.turn=0;
      const spaces=[[2,.42,1800,.03],[.55,.29,1500,.014],[1.8,.58,2400,.034],[.65,.23,4000,.014],[1.2,.34,2200,.022]];
      PB.setRoom(...spaces[leg]);water.x=side*3;water.z=-2;water.g=leg===2?.51:.18;cryptBed.fade(leg===2?.22:.09,.3);
      fx('drip0',{fix:true,x:-side*2,z:-3,y:2,g:.45,wet:.7});
      if(dr){dr.stop(.30);dr=null;mus.fade([.065,.13,.09,.19,.28][leg],.24);} } else { me_('bump', .7); down = now() + .3; }
  };
  tick((dt, t) => {
    if (!W.run || !W.on) return; world.gap=gap;world.steps=W.steps;world.leg=leg;world.turn=turn;gap -= dt * ([2.05,2.42,1.82,2.64,2.90][leg]) / K / (1 + .12 * tries); sway *= Math.exp(-dt * 2.2); h.x = sway + Math.sin(t * 7) * .25; h.z = Math.max(.35, gap * .8);
    slapT -= dt; if (slapT <= 0) { slapT=rnd(.21,.37);fx('slap' + pick([0, 1, 2]), { fix: true, x: h.x, y: -1.3, z: h.z, g:dr?.68:1.26,wet:.24, mode: 'poi' }); }
    if (leg < LEG.length-1 && W.steps > LEG[leg] - 6 && !dr) { dr = play('draft', { fix: true, x: sides[leg] * 2.2, z: -2.4, g: .2, loop: true, mode: 'poi', wet: .1, ref: 3 }); mus.fade(.035,.16); }
    if (dr) { const k = clamp(1 - (LEG[leg] - W.steps) / 6, 0, 1); dr.z = -2.4 * (1 - k) - .1; dr.x = sides[leg] * (2.2 - k * .8); dr.g = .8 + 1.7 * k; }
    if (leg < LEG.length-1 && W.steps >= LEG[leg]) turn = sides[leg];
  });
  h.g=.65;await say('nu_c_run',near_,{skip:false,gap:.025});h.g=2.35;reset();mode('feet');W.on=true;gap=11;cryptBed.fade(.12,.4);water.fade(.26,.35);mus.fade(.065,.45);
  // Replay a requested instruction outside the chase clock, preserving the
  // current leg and lead. No stale taps can become a wrong turn afterwards.
  let runHelp=false;
  S.replayAction=()=>{
    if(S.mode!=='feet'||world.phase!=='chase'||!W.on||runHelp)return;
    runHelp=true;W.on=false;clearInput();const hint=bark('nu_c_run',near_);
    wait(hint.dur+.10).then(()=>{
      runHelp=false;if(S.world!==world||world.phase!=='chase'||S.mode!=='feet')return;
      clearInput();last='';lastT=-9;fast=0;W.on=true;
    },()=>{runHelp=false;});
  };
  for (;;) {
    const r = await until(() => (gap < .3 && 'caught') || (leg>=LEG.length-1&&W.steps>=LEG.at(-1) && 'out')); if (r === 'out') break;
    S.falls++; W.on = false; mode('none'); dr && dr.stop(.1); dr = null; h.z = .3; mus.fade(.1, .2); me_('trip', .9); await say('uc', { fix: true, x: -.3, z: .35, g: 1.6 }, { skip: false }); me_('woosh', .6); h.g = 0; await wait(.7); await say('ux', mum);
    h.g=2.35;mus.fade(.12,.3); reset(); W.steps = LEG[0] - 9; gap = 8 + Math.min(4, ++tries); trips = 0; mode('feet'); W.on = true;
  }
  W.on=W.run=false;S.replayAction=null;world.phase='choice';mode('none');mus.stop(.35);water.fade(.07,.35);cryptBed.fade(.035,.4);
  await say('nu_c_door',null,{gap:.015});h.g=0;fx('doorc',{fix:true,x:0,z:.8,g:1.4,wet:.18});await wait(.49);
  const door={fix:true,x:0,z:1.3,wet:.22};
  // Three very different knocks, then breath. The pursuing monster turns
  // back into a voice. Give the plea and the player a genuine quiet gap.
  for(const [i,space] of [.21,.89,1.18].entries()){fx('bump',{...door,g:[1.58,1.12,.47][i],rate:.73+i*.028,mode:'poi'});await wait(space);}
  h.g=.42;h.z=1.6;h.x=0;h.speed(.85,.22);
  await say('u10',{...door,g:1.28,wet:.10},{skip:false,gap:.24});
  await wait(.82);
  await say('nu_c_tradeoff',mum,{skip:false,gap:.14});
  // The same choice remains available regardless of optional finds. Give a
  // longer private beat if the names were actually encountered this run.
  const knowsNames=world.names||store.get('epic.crypt.names',false);if(knowsNames)await wait(.32);await say('nu_c_tradeoff_pro',null,{gap:knowsNames?.20:.06});
  S.aid='nu_c_choose';await say('nu_c_choose',mum,{skip:false,gap:.04});mode('choice',['Leave it unlocked','Lock him in']);me_('good',.14);
  const p=await chosen();mode('none');S.aid=null;caption('');S.freed=p.k==='L';store.set('freed',S.freed);
  if(S.freed){
    // The free route is not just a nicer line: leaving the latch open
    // creates a short, careful retreat. He is heard behind you, and the
    // player must make five slow steps to give him space. There is no
    // fail timer; rushing pauses progress. The sealed route is shorter.
    world.huskOutcome='release';fx('chain',{...door,g:.64});
    await say('uo1',null,{gap:.05});await say('nu_c_free_move',null,{skip:false,gap:.05});
    world.phase='escape-care';world.steps=0;W.steps=0;W.double=null;W.run=false;last='';lastT=-9;fast=0;h.g=.62;let hurried=false;
    W.step=gap=>{
      if(W.steps>1&&gap<.30){
        W.steps--;world.steps=W.steps;h.z=Math.max(1.2,h.z-.35);h.g=Math.min(.85,h.g+.09);
        if(!hurried&&PB.focus<.12){hurried=true;bark('nu_c_stop',mum);}return;
      }
      h.z=1.6+W.steps*1.12;h.g=Math.max(.31,.66-W.steps*.06);
    };
    S.aid='nu_c_free_move';mode('feet');W.on=true;
    await until(()=>W.steps>=5);W.on=false;mode('none');world.huskOutcome='released';
    await wait(.53);await say('uo2',{fix:true,x:.2,z:6.8,g:2.1,ref:4,wet:.25},{gap:.14});
  }else{
    world.huskOutcome='sealed';fx('clunk',{...door,g:1.48,wet:.13});
    await wait(.23);await say('nu_c_lock',null,{gap:.28});
    await say('us2',{...door,g:1.12,wet:.18},{gap:.12});
    fx('bump',{...door,g:.51,rate:.66});await wait(1.23);
  }
  h.stop(.62);cryptBed.fade(.06,.3);water.fade(.06,.4);await wait(S.freed?.76:1.3);
  await say('u15',{g:1.5},{gap:.05});world.phase='complete';silence(.48);await wait(.52);
} });

// ------------------------------------------------------------------ 6. the tune lock
SC.push({ name: 'The tune lock', need: () => [...V(/^k/,/^nu_k_/,/^n3u_k_/), 'nave','lw_church','ep_shutter', 'chime0', 'chime1', 'chime2', 'no', 'good', 'clunk', 'vaultopen', 'boot0', 'boot1', 'boot2', 'boot3', 'boot4'], async go() {
  PB.setRoom(1.65,.36,2400,.026);put(0,0);
  // After the pumps and pursuit, this lock is an almost silent human-sized
  // place. The notes themselves carry the recognition, not a suspense bed.
  const bed=play('nave',{mode:'bed',loop:true,g:.064});
  const air=play('lw_church',{loop:true,x:3,z:9,y:3,g:.055,ref:4,wet:.38});
  const world=S.world={area:'Tune lock',phase:'approach',round:0,mistakes:0,replays:0,notes:0,knownCall:false,latches:0};S.area=world.area;
  let listen=false,bt=now()+1.7,guardZ=12,guardX=-5,step=0;
  tick((dt,t)=>{
    if(listen||PB.focus>.16)return;
    if(t>bt){bt=t+[.9,2.6,.62,1.25,3.3,.71][step++%6]*rnd(.91,1.12);guardX=clamp(guardX+(step%2?.62:.19),-5,4);play(pick(BOOTS),{x:guardX,z:guardZ,g:.34,ref:3,wet:.46,rate:.92});}
  });
  // A recognisable voice returns, abruptly and only briefly. The enemy's
  // physical approach occupies the gaps rather than sitting under the notes.
  await wait(.32);fx('clunk',{fix:true,x:0,z:-.65,g:.20,wet:.09});await wait(.21);
  await say('nu_k_entry',null,{gap:.10});await wait(.26);
  listen=true;await say('nu_k_radio',null,{skip:false,gap:.07});S.aid='nu_k_radio';
  const AT = [{ x: -1.3, z: -.25 }, { x: 0, z: -1.4 }, { x: 1.3, z: -.25 }], KEY = ['L', 'M', 'R'];
  let activeRing=null;const ring=i=>{if(activeRing&&!activeRing.dead)activeRing.stop(.10);return activeRing=play('chime'+i,{fix:true,...AT[i],g:1.2,ref:3,mode:'poi',wet:.16});};
  // the last round is the opening of the lullaby
  const a=Math.floor(rnd(0,3)),b=(a+pick([1,2]))%3,learned=!!store.get('epic.listening.dispatch',false);
  world.knownCall=learned;
  const rounds=[learned?[2,0,1]:[a,b,3-a-b],learned?[2,1,0]:[b,b,a,3-a-b],[0,1,2,1,0]];
  // Route evidence is useful, never a memory test with an inaccessible
  // solution. The same real notes sound before every round and on Repeat.
  for (let r = 0; r < rounds.length; r++) {
    const seq=rounds[r];let ok=false;world.round=r+1;
    while (!ok) {
      mode('none');listen=true;world.phase='listen';world.notes=0;bed.fade(.008,.16);air.fade(.01,.16);
      // Distinct dramatic pacing without changing note identity or the
      // canonical final lullaby pattern. No footsteps or exposition overlap.
      await wait(r===0?.36:r===1?.70:.95);
      for(const i of seq){ring(i);world.notes++;await wait(r===2?.52:r===0?.74:.62);}
      await wait(r===1?.24:.14);activeRing?.stop(.08);
      let replay = false; S.replayTune = () => { replay = true; clearInput(); };
      mode('bells');world.phase='repeat';world.notes=0;ok=true;
      for (const i of seq) { const p=await until(()=>replay?'replay':take('LMR')); if(p==='replay'){ok=false;world.replays++;break;} const j = p ? KEY.indexOf(p.k) : -1; if (j >= 0) ring(j); if(j!==i){ok=false;world.mistakes++;break;}world.notes++;await wait(.08); }
      S.replayTune = null;
      if(!ok){activeRing?.stop(.10);mode('none');world.phase='retry';if(!replay){me_('no',.25);await wait(.18);await say('kb',null,{gap:.12});}else await wait(.16);}
    }
    mode('none');world.phase='released';await wait(r===0?.18:r===1?.46:.78);activeRing?.stop(.12);
    // Separate latch positions climb towards the central bolt as the call is
    // accepted. Mechanical changes, not three identical confirmation sounds.
    world.latches=r+1;
    fx('clunk',{fix:true,x:[-.92,.82,0][r],z:[-1.1,-1.4,-.65][r],g:[.73,.86,1.05][r],wet:[.20,.24,.09][r],mode:'poi',priority:'critical'});await wait(r===0?.73:r===1?.28:.48);
    if(r===0){
      // We overhear the institution, not a tutorial. The patient isn't
      // allowed a name. This primes the listening chapel's discovery later.
      listen=true;guardZ=6.5;guardX=-2.5;if(learned){await say('n3u_k_dispatch',null,{gap:.12});await wait(.26);}
      fx('boot1',{x:-2.7,z:6.2,g:.65,ref:3,wet:.53});await wait(.29);
      await say('nu_k_warden_a',{x:-3.2,z:5.1,g:1.48,ref:6,wet:.29},{gap:.09});
      await wait(.18);
      await say('nu_k_warden_b',{x:2.1,z:5.9,g:1.65,ref:6,wet:.27},{gap:.10});
      await wait(.43);
    }else if(r===1){
      // A metal gate closes far behind. A brief hush, then the familiar
      // pattern begins. This is pressure, not an arbitrary timer.
      listen=true;guardZ=3.9;guardX=1.7;const barrier=fx('ep_shutter',{x:1,z:7,g:.29,ref:4,wet:.42});await wait(.74);barrier.stop(.18);await wait(.36);
    }

  }
  listen=true;world.phase='recognition';
  // The player has just physically replayed a memory. Do not explain it
  // twice. Leave the ringing tail and a moment to notice it themselves.
  await wait(.84);await say('nu_k_recognize',null,{gap:.28});await wait(.66);
  fx('vaultopen',{fix:true,x:0,z:-1,g:1.06,wet:.15});bed.fade(.065,.3);air.fade(.075,.3);
  world.phase='complete';await wait(1.23);silence(.47);await wait(.42);
} });

// ------------------------------------------------------------------ 7. the vault
registerMode('vault-ring',[['L','Turn left'],['R','Turn right'],['A','Fit stop'],['I','Leave the bench']],{ArrowLeft:'L',ArrowRight:'R',space:'A',e:'I'});
const vaultStopDelta=(target,angle)=>{const d=(target-angle)%360;return d>180?d-360:d< -180?d+360:d;};
const vaultPinRange=(indexed,done)=>indexed&&done===0?[18,30]:[60,140];
SC.push({ name: 'The vault', need: () => [...V(/^s/,/^t\d/,/^h[lrbf]$/,'navvault',/^nu_v_/, /^n3u_v_/, 'dr_vault_gate','da_near'), 'lw_vault','lw_creak','lw_grit','ep_archive_paper','ep_valve_clunk','ep_factory','ep_clockwork','ns3_wheel_ratchet','vault', 'tick', 'dial', 'clunk','no','good', 'whistle', 'vaultopen', 'tapeon', 'tapehiss','zin','zout','bump','step0','step1','step2','step3','step4',...BOOTS], async go() {
  PB.setRoom(3.9,.57,2200,.061);put(0,0);
  const world=S.world={part:'vault-explore',area:'Entrance passage',phase:'search',near:null,discoveries:[],wedge:false,stopRing:false,stopRingCentered:false,stopRingFitAttempts:0,pins:0};store.set('epic.vault.stopRing',false);
  // Long, sparse, cold fields with a distinct left/right material.
  // They disappear as the player's attention narrows to the cool metal dial.
  const vaultBed=play('vault',{mode:'bed',loop:true,g:.19});
  const archivalAir=play('lw_vault',{x:-7,z:-12,y:2.1,loop:true,g:.28,ref:5,wet:.66});
  const machineAir=play('ep_factory',{x:12,z:-7,y:-.8,loop:true,g:.13,ref:4,wet:.36,rate:.87});
  const vaultMap=acousticMap([[-5,5,-5,4],[3,10,-3,1],[7,13,-12,1],[1,10,-15,-10],[-5,4,-19,-10],[-2,2,-23,-16],[-11,-3,-3,1],[-12,-8,-14,1],[-11,-3,-17,-12],[-16,-10,-11,-6],[11,17,-9,-4],[13,17,-13.5,-8]],[
    {test:(x,z)=>x>13&&z<-9.1,name:'Service calibration bay',room:[.34,.12,3900,.009],stepWet:.12,rate:.97},
    {test:(x,z)=>x<-11.8,name:'Records alcove',room:[.58,.24,1800,.016],stepWet:.28,rate:.89},
    {test:(x,z)=>x>12.7,name:'Maintenance room',room:[.69,.29,3700,.018],stepWet:.48,rate:1.08},
    {test:(x,z)=>z<-16,name:'Safe chamber',room:[.84,.23,1950,.016],stepWet:.35,rate:.89},
    {test:(x,z)=>z<-8,name:'Stone archive',room:[3.6,.62,2250,.054],stepWet:.85,rate:.95},
    {test:()=>true,name:'Entrance passage',room:[3.4,.54,2200,.054],stepWet:.38,rate:1.05}
  ]);
  PB.map=vaultMap;const goal={x:0,z:-21},secrets=[
    {id:'vault-register',title:'The numbered register',line:'nu_v_register',x:-8.5,z:-15,sound:'ep_archive_paper',gain:.84},
    {id:'vault-testament',title:'An anonymous recording',line:'nu_v_record',x:-14,z:-8.8,sound:'tapeon',gain:.85},
    {id:'vault-wedge',title:'The brass wedge',line:'nu_v_wedge',x:15,z:-6.5,sound:'ep_valve_clunk',gain:.67,reward:'wedge'},
    {id:'vault-stop-ring',title:'The service stop ring',line:'n3u_v_ring_fit',x:15.4,z:-11.8,sound:'ep_clockwork',gain:.71,reward:'ring'}
  ];
  S.surveyLandmarks=[{id:'vault-safe',title:'Rhythmic ticking',...goal},...secrets.map((n,i)=>({id:n.id,title:['Paper rustle','Recorder click','Metal mechanism','Bench mechanism'][i],x:n.x,z:n.z,found:!!n.found}))];
  // Keep the original route to the safe, but both flanking corridors can
  // be taken freely and the new outlying rooms open onto them. The main
  // ticking and optional sound sources each have their own physical origin.
  let free=true,pulseAt=0,prev=null,wedge=false,nextObject=0;
  const mover=navigateMap(vaultMap,{free:()=>free,speed:3.5,onZone:z=>{if(!z)return;S.area=world.area=z.name;PB.setRoom(...z.room);vaultBed.fade(z.name==='Stone archive'?.27:z.name==='Records alcove'?.055:z.name==='Maintenance room'?.13:z.name==='Service calibration bay'?.035:z.name==='Safe chamber'?.055:.19,.42);}});
  for(const [i,n] of secrets.entries())n.next=now()+.45+i*1.55;
  setConfirmGoal(goal,1.8,'dr_vault_gate');S.aid='navvault';
  const vaultGuide=()=>{
    if(world.near){bark('da_near');return;}
    const portal=vaultMap.route(goal),a=rel(portal.x,portal.z).a;
    bark(Math.abs(a)<.4?'hf':Math.abs(a)>2.3?'hb':a<0?'hl':'hr');
  };
  S.replayAction=vaultGuide;
  async function calibrateRing(n){
    free=false;world.near=null;world.phase='ring-workshop';world.part=null;mode('none');
    for(const v of PB.srcs)if(v.n==='ep_clockwork'&&!v.loop&&!v.stopping)v.stop(.12);
    machineAir.fade(.025,.22);vaultBed.fade(.015,.20);archivalAir.fade(.035,.25);
    fx('clunk',{fix:true,x:.24,z:-.53,g:.44,wet:.035});await wait(.23);
    await say('n3u_v_ring',null,{gap:.07});await say('n3u_v_ring_aid',null,{skip:false,gap:.06});
    let angle=0,target=pick([-1,1])*rnd(30,48),lastNotch=0,tt=0,helping=false,fitted=false;
    const delta=()=>vaultStopDelta(target,angle);
    S.aid='n3u_v_ring_aid';mode('vault-ring');
    S.replayAction=()=>{if(helping||S.mode!=='vault-ring')return;helping=true;clearInput();const h=bark('n3u_v_ring_aid');
      wait(h.dur+.06).then(()=>{helping=false;if(S.world===world&&S.mode==='vault-ring')clearInput();},()=>{helping=false;});};
    const off=tick(dt=>{
      if(S.mode!=='vault-ring'||helping)return;
      const turn=(held.R?1:0)-(held.L?1:0);angle+=turn*dt*(Math.abs(delta())<22?31:58);
      if(Math.floor(angle/9)!==lastNotch){lastNotch=Math.floor(angle/9);fx('dial',{fix:true,x:0,z:-.54,y:-.3,g:.12,wet:.03,rate:1.1});}
      const d=delta(),p=clamp(d,-90,90)*Math.PI/180;world.stopRingCentered=Math.abs(d)<10;world.stopRingOffset=d;
      tt-=dt;if(tt<=0){const near=1-Math.min(1,Math.abs(d)/90);tt=Math.abs(d)<8?.11:.5-near*.27;
        fx('tick',{fix:true,x:Math.sin(p)*1.25,z:-Math.cos(p)*1.25,g:.85+near*.75,mode:'poi',priority:'critical',invariant:true,rate:Math.abs(d)<8?1.5:.85+near*.3,wet:.045});}
    });
    try{
      for(;;){
        const p=await until(()=>!helping&&take('AI'));if(p.k==='I')break;
        world.stopRingFitAttempts++;
        if(Math.abs(delta())<10){fitted=true;break;}
        me_('no',.20);await wait(.14);
      }
    }finally{off();S.replayAction=vaultGuide;mode('none');}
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
  // An ancient structural sound dies high above before anyone speaks.
  fx('lw_creak',{x:-5,z:-11,y:4.8,g:.49,ref:6,wet:1.1});await wait(.69);
  await say('nu_v_enter',null,{gap:.16});await say('nu_v_route',null,{gap:.07});
  // A first visit resumed directly here still gets the detailed control
  // explanation; returning explorers already learned it in the galleries.
  const visited=store.get('visited',[]);if(!visited.includes(2)&&!visited.includes(5))await say('navvault',null,{gap:.04});mode('walk');
  const cues=tick((dt,t)=>{
    if(!free||S.mode!=='walk')return;
    const portal=vaultMap.route(goal);S.nav={...portal,final:goal};const p=rel(goal.x,goal.z);
    const near=secrets.find(n=>!n.found&&rel(n.x,n.z).d<2.2&&vaultMap.sight(me,n));world.near=near?.id||null;
    if(world.near!==prev&&world.near)me_('good',.12);prev=world.near;
    if(t>=pulseAt&&PB.focus<.16){
      pulseAt=t+(p.d<4?.52:.85);const through=vaultMap.sight(me,goal);
      play('tick',{...portal,g:through?(p.d<5?1.25:.91):.84,ref:5,wet:through?.16:.46,mode:'poi',skipMap:true,rate:1});
    }
    if(PB.focus>.18||t<nextObject)return;
    for(const n of secrets){
      if(t<n.next||(n.reward==='ring'&&n.found))continue;const d=rel(n.x,n.z).d;if(d>18)continue;const gain=n.gain*(n.found?.38:1);
      n.next=t+rnd(d<6?3.8:5.4,d<6?6.2:9.4);nextObject=t+rnd(.88,1.65);
      if(vaultMap.sight(me,n))fx(n.sound,{x:n.x,z:n.z,g:gain,ref:3.5,wet:.32,mode:'poi'});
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
    if(n.reward==='ring'){await calibrateRing(n);continue;}
    free=false;n.found=true;const foundLandmark=S.surveyLandmarks?.find(x=>x.id===n.id);if(foundLandmark)foundLandmark.found=true;world.near=null;world.discoveries.push(n.id);mode('none');
    fx(n.sound,{x:n.x,z:n.z,g:n.gain,ref:3,wet:.30,mode:'poi'});await wait(n.id==='vault-testament'?.44:.21);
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
  archivalAir.stop(.42);machineAir.stop(.42);vaultBed.fade(.035,.43);
  // Broad room recedes into touch: close cylinder rattle, dry hands on
  // metal, no hint from behind until the first pin releases.
  put(0,0);PB.setRoom(.64,.19,1800,.013);
  fx('clunk',{fix:true,x:.14,z:-.68,y:-.25,g:.46,wet:.06});await wait(.34);
  await say('nu_v_safe',null,{gap:.08});
  if(world.stopRing){fx('ep_valve_clunk',{fix:true,x:.26,z:-.59,g:.45,wet:.035});await wait(.26);await say('n3u_v_ring_use',null,{gap:.08});}
  await say('nu_v_instruction',null,{skip:false,gap:.06});
  let ang=0,target=0,tt=0,notch=0,whis=null,done=0,dialHelping=false;
  const diff=()=>vaultStopDelta(target,ang);
  const newPin=()=>{const limits=vaultPinRange(world.stopRing,done);const delta=pick([-1,1])*rnd(...limits);target=ang+delta;
    if(done===0)world.firstPinSpan=Math.abs(delta);};
  newPin();mode('dial');S.aid='nu_v_instruction';
  S.replayAction=()=>{
    if(S.mode!=='dial'||dialHelping)return;
    dialHelping=true;clearInput();const hint=bark('nu_v_instruction');
    wait(hint.dur+.08).then(()=>{dialHelping=false;if(S.world===world&&S.mode==='dial')clearInput();},()=>{dialHelping=false;});
  };
  tick((dt, t) => {
    if(S.mode!=='dial'||dialHelping)return;
    const turn = (held.R ? 1 : 0) - (held.L ? 1 : 0), d0 = Math.abs(diff()); ang += turn * dt * (d0 < 22 ? 34 : 82);
    if (Math.floor(ang / 9) !== notch) { notch = Math.floor(ang / 9); fx('dial', { fix: true, x: 0, z: -.7, y: -.4, g:.11,rate:rnd(1.09,1.16) }); }
    const d=diff();world.pins=done;world.centered=Math.abs(d)<(wedge?13:10);const a= clamp(d, -90, 90) * Math.PI / 180, near = 1 - Math.min(1, Math.abs(d) / 90); tt -= dt;
    if (tt <= 0) { tt = Math.abs(d) < 8 ? .11 : .5 - near * .27; fx('tick', { fix: true, x: Math.sin(a) * 1.4, z: -Math.cos(a) * 1.4, g: .8 + near * .9, mode: 'poi', priority:'critical',invariant:true,rate: Math.abs(d) < 8 ? 1.5 : .85 + near * .3, wet:.065});}
  });
  while (done < 3) {
    const p=await until(()=>!dialHelping&&take(['A']));
    if(p&&Math.abs(diff())<(wedge?13:10)){
      done++;world.pins=done;mode('none');fx('clunk',{fix:true,x:0,z:-.8,g:1.15});
      if(done===1){
        await wait(.19);await say('s2',null,{gap:.04});newPin();
        // The whistle rises slowly on a real approach from behind. It
        // becomes a storytelling threat, never a competing target.
        whis=play('whistle',{x:6,z:34,g:1.28,ref:5,wet:.94,mode:'poi',loop:true});
        let st=0;tick((dt,t)=>{
          whis.z=Math.max(5.6,whis.z-dt*1.32);whis.x=Math.max(.8,whis.x-dt*.24);
          if(S.mode!=='dial'||dialHelping)return;
          const critical=Math.abs(diff())<28;whis.g=critical?.13:.58;
          st-=dt;if(st<=0){st=rnd(.45,.91);play(pick(BOOTS),{x:whis.x,z:whis.z,g:critical?.09:.36,ref:3,wet:.47});}
        });
        await wait(.82);whis.g=.25;await say('nu_v_whistle',null,{gap:.04});mode('dial');
      }else if(done===2){
        await wait(.14);await say('s3',null,{gap:.02});whis.g=0;const recognition=play('whistle',{x:whis.x,z:whis.z,g:1.15,ref:5,wet:.44,mode:'poi',invariant:true});await wait(1.03);recognition.stop(.10);
        // Let the familiar whistle be heard first; the character makes
        // the recognition without telling us whose it is.
        whis.g=.19;await say('s4',null,{gap:.11});await wait(.40);
        newPin();mode('dial');
      }
    }else{
      // Guidance and mechanical ticks never compete. Return control as soon
      // as the short corrective line finishes, with the same pin intact.
      mode('none');me_('no',.25);await wait(.14);await say('sm',null,{gap:.04});mode('dial');
    }
  }
  mode('none');S.replayAction=null;world.phase='revelation';fx('vaultopen',{fix:true,x:0,z:-1,g:1.3});whis.fade(.68);await wait(1.3);await say('s6',null,{gap:.10});
  whis.stop(.43);vaultBed.fade(.015,.3);me_('tapeon',.50);await wait(.53);const hiss=play('tapehiss',{fix:true,x:0,z:-.7,g:.15,loop:true});
  await say('t1',{fix:true,x:0,z:-.7,wet:.025},{skip:false,gap:.21});
  // Knowledge of the water and hearing lessons can now come together.
  // The tape's canonical second subject is untouched; no added identity spoiler.
  await wait(.79);await say('t2',{fix:true,x:0,z:-.7,wet:.025},{skip:false,gap:.13});hiss.stop(.12);
  await wait(1.46);await say('t3',null,{gap:.045});await wait(.94);
  play('whistle',{fix:true,x:-.35,z:1.1,g:.78,ref:3,wet:.13,mode:'poi'});await wait(1.43);world.phase='complete';silence(.12);await wait(.45);
} });

// ------------------------------------------------------------------ the fight: free-moving, audio-first arena
const FIGHTFX=['swoop','charge','zap','grab','ring','clang','rattle','whiff','swing','punch0','punch1','punch2','breath','chain','bump','woosh','boom','heart','cloth','fall','baton','crack','slap0','slap1','slap2','step0','step1',...BOOTS];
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
function arena({phase=0,training=false,kindOnly=null,hp=8,foe=6,assist=0}={}){
  // World positions are actual PB listener and source positions. No snap-to-side attack mapping.
  const A={phase,training,kindOnly,hp,maxHP:hp,foe,maxFoe:foe,energy:1,x:0,z:-3.9,state:'approach',kind:null,
    blocked:0,evades:0,hits:0,misses:0,damage:0,travel:0,guardTime:0,attackAt:0,attempts:0,finished:false,
    recoverUntil:0,windEnd:0,tele:null,stepAt:0,stepSide:1,enemyStepAt:0,openAt:0,heartAt:0,nextCue:0,orbit:Math.random()<.5?-1:1,
    target:null,attackNumber:0,breathAt:0,wallAt:0,wasGuard:false,start:now(),activeTime:0,helping:false,helpUntil:0,helpVoice:null};
  put(0,0);
  const limit=(x,z)=>({x:clamp(x,-5.2,5.2),z:clamp(z,-4.3,4.3)});
  const d=()=>Math.hypot(A.x-me.x,A.z-me.z);
  const side=()=>Math.sign(A.x-me.x)||1;
  const position=()=>({x:A.x,z:A.z,mode:'poi',wet:.10});
  function sound(n,g=1,extra={}){return fx(n,{...position(),g,...extra});}
  function enemyMove(x,z,speed,dt){const dx=x-A.x,dz=z-A.z,l=Math.hypot(dx,dz);if(l<.03)return;
    const v=Math.min(l,speed*dt);let p=limit(A.x+dx/l*v,A.z+dz/l*v);
    // Enemies stay outside the listener's body; attacks can still reach.
    if(Math.hypot(p.x-me.x,p.z-me.z)<.66)return;A.x=p.x;A.z=p.z;
  }
  function recovery(t,evaded){
    A.state='recover';A.recoverUntil=t+(training?3.8:phase===2?2.35:2.85)*soft()+assist*.28;
    A.openAt=t;A.nextCue=t+.55;
    if(evaded){A.evades++;sound('whiff',1.05);}
    sound('rattle',1.8,{ref:4,wet:.12});
  }
  function telegraph(t){
    const sequence=phase===0?['swing','swing','charge','swing','grab']:phase===1?['grab','charge','swing','grab','swing']:['charge','swing','grab','swing','charge'];
    A.kind=kindOnly||sequence[A.attackNumber++%sequence.length];A.attempts++;A.state='windup';A.target={x:me.x,z:me.z};
    const duration=(training?1.75:phase===2?1.28:phase===1?1.5:1.65)*soft()+assist*.14;
    A.windEnd=t+duration;A.windStart=t;
    for(const s of PB.srcs)if(/^(rattle|chain|whiff|swing)/.test(s.n)&&!s.loop&&!s.stopping)s.stop(.09);
    A.tele=sound({swing:'swoop',charge:'charge',grab:'grab'}[A.kind],A.kind==='charge'?1.7:2.1,{ref:4,wet:.025,rate:clamp(1/duration,.65,1.1)});
    PB.musicVol(.18,.12);A.nextCue=t+.62;
  }
  function impact(t){
    const kind=A.kind,dist=d(),offset=Math.hypot(me.x-A.target.x,me.z-A.target.z);
    if(A.tele)A.tele.stop(.05);A.tele=null;
    // The committed target cannot magically follow the player. Evade physically.
    const hit=dist<(kind==='grab'?1.55:kind==='charge'?2.05:1.72)&&offset<(kind==='grab'?1.3:kind==='charge'?1.45:1.75);
    const guarding=held.G&&A.energy>.18;
    if(!hit) recovery(t,true);
    else if(kind==='swing'&&guarding){A.blocked++;A.energy=Math.max(0,A.energy-.15);sound('clang',1.5,{wet:.07});me_('ring',.65);recovery(t,false);}
    else {
      A.hp=Math.max(0,A.hp-(kind==='swing'?1:2));A.damage++;A.energy=Math.max(.10,A.energy-.08);
      fx(kind==='charge'?'zap':kind==='grab'?'chain':'punch1',{fix:true,x:clamp((A.x-me.x)*.3,-.55,.55),z:-.2,g:1.6,mode:'poi'});me_('breath',.65);
      recovery(t,false);
    }
    PB.musicVol(.39,.45);
  }
  function strike(t){
    if(t<A.attackAt)return;
    A.attackAt=t+.64;
    if(A.energy<.17){if(t>A.breathAt){A.breathAt=t+1;me_('breath',.85);}return;}
    A.energy-=.17;me_('swing',.42);
    // A short in-range step follows the direction of the audible opponent; it is not
    // a teleport and cannot rescue distance mistakes. This makes touch single-finger viable.
    const dist=d(),dx=A.x-me.x,dz=A.z-me.z;
    if(dist<2.15&&dist>.76){const v=Math.min(.42,dist-.76),p=limit(me.x+dx/dist*v,me.z+dz/dist*v);me.x=p.x;me.z=p.z;}
    if(d()>1.8){A.misses++;me_('whiff',.64);return;}
    if(A.state==='recover'){
      A.hits++;A.foe=Math.max(0,A.foe-1);sound(pick(['punch0','punch1','punch2']),1.7,{wet:.08});sound('chain',.75);me_('good',.32);
      // Pushback is real: stay close for a follow-up or retreat.
      const r=d();if(r>.01){const p=limit(A.x+(A.x-me.x)/r*.33,A.z+(A.z-me.z)/r*.33);A.x=p.x;A.z=p.z;}
      A.energy=Math.min(1,A.energy+.035);if(A.foe<=0){A.finished=true;A.state='won';}
    }else if(A.state==='windup'&&A.kind==='swing'&&d()<1.23&&t<A.windEnd-.4){
      // A risky close interrupt, not a mandatory response to chains.
      A.hits++;A.foe=Math.max(0,A.foe-1);sound('punch0',1.65);A.tele?.stop(.07);A.tele=null;recovery(t,false);if(A.foe<=0){A.finished=true;A.state='won';}
    }else {A.misses++;sound('clang',.95);A.energy=Math.max(0,A.energy-.10);}
  }
  const oldReplay=S.replayAction;
  // Requested help is not a punishment. Stop the danger tell, freeze the
  // actual encounter during words, then restart the SAME committed attack
  // from a full directional tell without resetting progress or retargeting.
  const battleRepeat=()=>{
    if(S.mode!=='arena'||A.finished||A.helping||!S.aid)return;
    const hasVoice=combatAsset(S.aid),v=hasVoice?bark(S.aid,{fix:true,x:.15,z:-1,g:1.18,wet:.055,priority:'critical'}):null;
    if(hasVoice&&!v?.dur)return; // Another foreground line owns the speech lane.
    clearInput();A.tele?.stop(.045);A.tele=null;
    if(!hasVoice)combatHint(S.aid);
    A.helpVoice=v;A.helping=true;A.helpUntil=now()+(v?.dur||2.5)+.10;PB.musicVol(.12,.1);
    if(S.world?.combat)S.world.combat.helping=true;
  };
  S.replayAction=battleRepeat;
  const off=tick((dt,t)=>{
    if(S.mode!=='arena'||A.finished)return;
    if(A.helping){
      // Use the real dt for absolute clocks; no stamina, enemy, countdown or
      // practice timer progresses under an explicitly requested instruction.
      for(const key of ['start','attackAt','stepAt','enemyStepAt','openAt','heartAt','nextCue','breathAt','wallAt','recoverUntil','windStart','windEnd']){
        if(Number.isFinite(A[key]))A[key]+=dt;
      }
      if(t<A.helpUntil)return;
      A.helping=false;A.helpVoice=null;clearInput();
      if(A.state==='windup'){
        const duration=Math.max(.9,A.windEnd-A.windStart);A.windStart=t;A.windEnd=t+duration;A.nextCue=t+.62;
        A.tele=sound({swing:'swoop',charge:'charge',grab:'grab'}[A.kind],A.kind==='charge'?1.7:2.1,{ref:4,wet:.025,rate:clamp(1/duration,.65,1.1)});
        PB.musicVol(.18,.12);
      }else PB.musicVol(.39,.4);
      if(S.world?.combat)S.world.combat.helping=false;return;
    }
    dt=Math.min(dt,.060);A.activeTime+=dt;
    const sx=(held.R?1:0)-(held.L?1:0),sz=(held.B?1:0)-(held.F?1:0),moving=Math.hypot(sx,sz);
    const guard=!!held.G&&A.energy>.08;if(guard&&!A.wasGuard)me_('cloth',.35);A.wasGuard=guard;
    if(moving){const speed=(guard?1.58:2.65)*(A.energy<.12?.80:1),p=limit(me.x+sx/moving*speed*dt,me.z+sz/moving*speed*dt);
      const travel=Math.hypot(p.x-me.x,p.z-me.z),allowed=Math.hypot(p.x-A.x,p.z-A.z)>.69;
      if((travel<.001||!allowed)&&t>A.wallAt){A.wallAt=t+.85;me_('bump',.25);}
      if(allowed&&travel>=.001){A.travel+=travel;me.x=p.x;me.z=p.z;
        if(t>=A.stepAt){A.stepAt=t+.29;A.stepSide=-(A.stepSide||1);footstep(A.stepSide,{surface:'stone',g:.98,wet:.1});}}
    }
    if(guard){A.guardTime+=dt;A.energy=Math.max(0,A.energy-dt*.105);}
    else A.energy=Math.min(1,A.energy+dt*(moving?.15:.27));
    if(A.hp<3&&t>A.heartAt){A.heartAt=t+1.6;me_('heart',.50);}
    let p;while((p=take('LRFBGA'))){if(p.k==='A')strike(t);}
    if(A.finished)return;
    if(held.A&&t>=A.attackAt)strike(t); // deliberate held attack, capped by recovery and stamina
    if(A.state==='approach'){
      const dx=me.x-A.x,dz=me.z-A.z,r=Math.hypot(dx,dz),wanted=kindOnly==='charge'||phase===2?1.85:1.52;
      if(r>wanted+.14){enemyMove(me.x-(dx/r)*wanted,me.z-(dz/r)*wanted,training?1.55:phase===2?2.3:1.8,dt);}
      else if(t>A.start+.55)telegraph(t);
      if(phase>0&&!training&&r>1.8&&r<4.5){const dx=A.x-me.x,dz=A.z-me.z;enemyMove(A.x-dz/r*A.orbit,A.z+dx/r*A.orbit,phase===2?1.2:.75,dt);}
    }else if(A.state==='windup'){
      const k=clamp((t-A.windStart)/(A.windEnd-A.windStart),0,1);
      if(A.kind!=='swing'&&k>.56)enemyMove(A.target.x,A.target.z,(A.kind==='grab'?3.5:2.6)*(phase===2?1.2:1),dt);
      if(A.tele){A.tele.x=A.x;A.tele.z=A.z;}
      if(t>A.nextCue&&t<A.windEnd-.26){A.nextCue=t+.6;sound(A.kind==='charge'?'charge':A.kind==='grab'?'grab':'swoop',1.0,{ref:4,wet:.03,rate:1.35});}
      if(t>=A.windEnd)impact(t);
    }else if(A.state==='recover'){
      // Never say "open" as the opening closes: the last rattle must be over before he swings.
      if(t>A.nextCue&&A.recoverUntil-t>.75){A.nextCue=t+.78;sound('rattle',1.3,{ref:4,wet:.05});}
      if(t>=A.recoverUntil){A.state='approach';A.start=t-.3;A.kind=null;A.orbit*=-1;}
    }
    if(A.state==='approach'||A.state==='windup'){
      if(t>A.enemyStepAt){A.enemyStepAt=t+(phase===2?.34:.48);sound(pick(BOOTS),.92,{ref:4,wet:.2,rate:phase===2?1.12:.96});}
    }
    if(A.hp<=0){A.finished=true;A.state='down';}
    S.world.combat={phase:A.phase+1,training:A.training,kind:A.kind,state:A.state,x:A.x,z:A.z,playerX:me.x,playerZ:me.z,distance:d(),
      hp:A.hp,maxHP:A.maxHP,foe:A.foe,maxFoe:A.maxFoe,energy:A.energy,blocked:A.blocked,evades:A.evades,hits:A.hits,misses:A.misses,
      damage:A.damage,travel:A.travel,attempts:A.attempts,activeTime:A.activeTime,helping:A.helping,guard:guard,remaining:Math.max(0,(A.state==='windup'?A.windEnd:A.recoverUntil)-t)};

  });
  A.stop=()=>{off();A.tele?.stop(.07);A.helpVoice?.stop(.05);if(S.replayAction===battleRepeat)S.replayAction=oldReplay;PB.musicVol(.4,.3);};
  return A;
}
const allCombatAssets=()=>V(...COMBAT_LINES).filter(n=>PB.index[n]);
// ------------------------------------------------------------------ 8. a lesson, remembered
SC.push({name:"Lara's lesson",need:()=>[...V('q0','qs',/^nf_lara_/,/^n3f_train_/),...allCombatAssets(),...FIGHTFX,'wind','fire','vault','ok','good','whistle'],async go(){
  put(0,0);PB.setRoom(1.3,.35,2400,.02);
  const vault=play('vault',{mode:'bed',loop:true,g:.20});
  // The Captain has followed us from the safe. The whistle and the player's
  // breath establish why the memory arrives, before anyone explains it.
  const wh=play('whistle',{x:1.1,z:6.5,g:.62,ref:4,wet:.42,mode:'poi'});
  me_('breath',.36);await wait(Math.min(wh.dur,1.30));wh.stop(.18);
  if(!S.practice&&store.get('combatV2Learned',false)){
    S.aid='qs';await say('qs',null,{skip:false,gap:.10});mode('choice',['Train with Lara','Go to the fight']);
    const p=await chosen();mode('none');S.aid=null;
    if(p.k==='R'){vault.stop(.20);return;}
  }
  await say('q0',null,{gap:.08});vault.stop(.54);await wait(.30);
  me_('woosh',.18);await wait(.26);PB.setRoom(.5,.12,5000,.03);
  const wind=play('wind',{mode:'bed',loop:true,g:.055});
  const fire=play('fire',{x:3.2,z:-2.8,g:.26,loop:true,wet:.06});
  const lar={fix:true,x:.34,z:-.92,g:1.16,wet:.05};
  // Intimate, human rather than instructional. The answers arrive quickly
  // until the little admission that changes Lara's approach.
  await wait(.42);await say('nf_lara_shake',lar,{gap:.04});
  await say('nf_lara_cold',null,{gap:.02});await say('nf_lara_no',lar,{gap:.32});
  await say('nf_lara_stay',null,{gap:.46});await say('nf_lara_listen',lar,{gap:.10});
  fire.fade(.10,.35);wind.fade(.035,.3);
  S.world={combat:null,phase:'lesson'};
  let reached=false, coached=false, praised=false;
  const passed=new Set();
  const drills=[
    {line:'cf2',kind:'swing',test:a=>a.blocked>=1},
    {line:'cf3',kind:'charge',test:a=>a.evades>=1},
    {line:'cf4',kind:'grab',test:a=>a.evades>=1},
    {line:'cf5',kind:'swing',test:a=>a.hits>=2}
  ];
  async function movement(){
    S.aid='cf1';await combatSay('cf1');
    S.world.combat=null;mode('arena');const A=arena({training:true,kindOnly:'swing',hp:20,foe:999});
    try {
      // Repeat temporarily suspends the arena clock. Count actual opportunity
      // to practise, not time spent listening to instructions.
      await until(()=>A.travel>1.6||A.activeTime>=12);
      reached=A.travel>1.6;
    } finally {A.stop();mode('none');}
    if(!reached)await combatSay('cf7');
  }
  async function drill({line,kind,test}){
    S.aid=line;await combatSay(line);S.world.combat=null;mode('arena');
    const A=arena({training:true,kindOnly:kind,hp:20,foe:999});
    let success=false;
    try {await until(()=>test(A)||(A.attempts>=5&&A.state!=='windup')||A.activeTime>=32);success=test(A);}
    finally {A.stop();mode('none');}
    if(!success){
      if(!coached){coached=true;await say('nf_lara_retry',lar,{gap:.06});await combatSay('cf8');}
      else {me_('breath',.32);await wait(.20);}
    }else{
      passed.add(line);me_('good',.18);await wait(.14);
      if(!praised){praised=true;await say('nf_lara_good',lar,{gap:.12});}
    }
  }
  await movement();
  for(const d of drills)await drill(d);
  // No mastery announcement for a player who hasn't actually met the goals.
  // Offer one untimed, voluntary remedial round that repeats ONLY missed
  // tasks; progress through the story is not held hostage to it.
  if(!reached||passed.size!==drills.length){
    S.aid='n3f_train_choice';await say('n3f_train_choice',lar,{skip:false,gap:.15});
    mode('choice',['Practise missed skills','Move on']);const again=await chosen();
    mode('none');S.aid=null;
    if(again.k==='L'){
      if(!reached)await movement();
      for(const d of drills)if(!passed.has(d.line))await drill(d);
    }
  }
  S.aid=null;
  const mastered=reached&&passed.size===drills.length;
  if(mastered){
    await combatSay('cf6');
    await say('n3f_train_ready',null,{gap:.20});
    if(!S.practice)store.set('combatV2Learned',true);
  }else{
    // The player can still fight without a false success message. The
    // existing safety guard for stuck players remains in the boss encounter.
    await combatSay('cf8');
  }
  fire.fade(.20,.40);await wait(.22);
  await say('nf_lara_whatif',null,{gap:.24});await say('nf_lara_stop',lar,{gap:.13});
  // Her last advice pays off when bodily recognition breaks the fight.
  await say('nf_lara_end',lar,{gap:.12});
  fire.stop(.46);wind.stop(.45);await wait(.41);me_('woosh',.16);await wait(.20);silence(.28);
}});


// ------------------------------------------------------------------ 9. the captain
SC.push({name:'The captain',need:()=>[...V('d1','d2','dt2','dt3','dt4','dq1','dq3','dl','m1',/^nf_cap_/,/^n3f_cap_/,'n4f_cap_mix'),...allCombatAssets(),...FIGHTFX,'mfight','vault','good','mbox','whistle'],async go(){
  PB.setRoom(1.5,.35,3000,.025);put(0,0);
  const room=play('vault',{mode:'bed',loop:true,g:.16});
  // A familiar broadcast finally applies to us. Distant public authority,
  // then a private whistle in the passage; the two sounds do not compete.
  await say('m1',{x:-5,z:-10,y:5,g:.98,ref:7,wet:.72},{gap:.18});
  const wh=play('whistle',{x:1.4,z:6.1,g:.8,ref:4,wet:.24,mode:'poi'});
  const whistleStart=now();
  const approachWhistle=tick(()=>{const t=clamp((now()-whistleStart)/2.60,0,1);wh.x=1.4-.3*t;wh.z=6.1-3.1*t;});
  await wait(Math.min(wh.dur,2.60));approachWhistle();wh.stop(.19);
  fx('boot0',{x:1.4,z:2.9,g:.83,ref:4,wet:.28});await wait(.25);
  await say('d1',{x:1.1,z:2.2,g:1.32,wet:.18},{gap:.07});
  fx('boot2',{x:2.1,z:.8,g:.82,ref:4,wet:.14});await wait(.20);
  await say('nf_cap_tape',{x:1.7,z:0,g:1.3,wet:.12},{gap:.11});
  await say('nf_cap_names',null,{gap:.18});
  fx('boot3',{x:.8,z:-1.5,g:.85,ref:4,wet:.10});await wait(.24);
  const cap={x:.35,z:-2.1,g:1.27,wet:.10};
  await say('nf_cap_cost',cap,{gap:.34});
  await say('d2',cap,{gap:.10});fx('baton',{x:0,z:-2.2,g:.87,wet:.08});await wait(.17);
  await combatSay('n3f_cap_guard');
  // Free-moving combat remains exactly the proven arena. A reduced score
  // allows rush, crackle, chain, footsteps and the rattle to retain priority.
  const mus=play('mfight',{mode:'music',loop:true,g:.18,sync:true});S.world={combat:null,phase:'fight'};
  const HP=[10,8,7][S.diff];let assist=0,retrySpoken=false;
  // Three recognisably different fighting styles instead of three repetitions
  // of the same mixed telegraph at ever higher durability. Phase one uses a
  // baton and guard timing; the second commits to electrically telegraphed
  // lunges, so movement is valuable; the final phase combines all counters
  // at the existing faster tempo. The real arena mechanics stay unchanged.
  const stages=[
    {style:'baton',kindOnly:'swing',aid:'n3f_cap_guard',foe:4},
    {style:'charge',kindOnly:'charge',aid:'n3f_cap_charge',foe:4},
    {style:'mixed',kindOnly:null,aid:'n4f_cap_mix',foe:6}
  ];
  for(let ph=0;ph<3;ph++){
    if(ph===1){
      mode('none');mus.fade(.018,.27);room.fade(.10,.24);
      me_('breath',.38);await wait(.24);
      await say('nf_cap_training',{x:0,z:-2.1,g:1.3,wet:.08},{gap:.16});
      await say('nf_cap_finn',null,{gap:.08});
      // He changes weapon posture. The brief electrical onset belongs to
      // the interphase, not a fake or live attack cue. No movement required.
      fx('zap',{x:0,z:-2.1,g:.58,wet:.11});await wait(.20);
      await combatSay('n3f_cap_charge');
      mus.speed(1.03,.3);mus.fade(.20,.32);
    }
    if(ph===2){
      mode('none');mus.fade(.015,.24);room.fade(.08,.26);await wait(.32);
      if(S.freed===false){
        await say('dq3',{x:0,z:-2.1,g:1.3,wet:.08},{gap:.42});
        await say('nf_cap_locked',null,{gap:.32});
      }
      await say('dt2',{x:0,z:-2.1,g:1.3,wet:.10},{gap:.10});
      if(S.freed===true){
        // The unlocked door earlier gives this individual a real action and
        // the player a shorter third phase. No tally or reward announcement.
        fx('slap0',{x:-7,z:-4,g:1.03,mode:'poi'});await wait(.20);
        fx('slap1',{x:-4.2,z:-3,g:1.08,mode:'poi'});await wait(.13);
        fx('slap2',{x:-2.1,z:-2.1,g:1.16,mode:'poi'});await wait(.12);
        await say('dq1',{x:-1.5,z:-2,g:1.39,wet:.14},{gap:.06});
        fx('fall',{x:.5,z:-1.8,g:1.27,mode:'poi'});fx('chain',{x:.5,z:-1.6,g:.92});
        await wait(.25);await say('nf_cap_husk',null,{gap:.09});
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
    const base=stage.foe-(S.diff===0?1:0)+(S.diff===2?1:0)-(ph===2&&S.freed===true?2:0);
    let remaining=base;
    for(;;){
      S.aid=stage.aid;S.world={combat:null,phase:'fight',style:stage.style};mode('arena');
      const A=arena({phase:ph,kindOnly:stage.kindOnly,hp:HP+assist,foe:remaining,assist});
      try {await until(()=>A.finished);}
      finally {A.stop();mode('none');}
      remaining=A.foe;
      if(A.state==='won'){
        if(ph!==2){mus.fade(.025,.22);fx('chain',{x:.2,z:-1.6,g:.67,wet:.10});me_('breath',.35);await wait(.34);}
        break;
      }
      S.falls++;assist=Math.min(5,assist+1);mus.fade(.012,.20);me_('fall',.52);await wait(.32);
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
  mode('none');mus.fade(0,.30);room.fade(.045,.36);
  await wait(.33);const memoryBox=play('mbox',{fix:true,x:.04,z:-.72,g:.58,wet:.14,mode:'poi'});
  await wait(Math.min(memoryBox.dur,3.10));memoryBox.stop(.28);await wait(.25);
  await say('nf_cap_tune',null,{gap:.26});
  await say('dt4',{x:0,z:-1.6,g:1.26,wet:.08},{gap:.48});
  await say('nf_cap_wait',{x:0,z:-1.6,g:1.14,wet:.07},{gap:.36});
  await combatSay('cf13');
  for(;;){
    S.world={combat:null,phase:'fight',style:'last-grab'};S.aid='cf13';mode('arena');const last=arena({phase:1,kindOnly:'grab',hp:HP+assist,foe:1,assist:2+assist});
    try {await until(()=>last.finished);}finally {last.stop();mode('none');}
    if(last.state==='won')break;
    S.falls++;assist=Math.min(5,assist+1);
    if(!retrySpoken){retrySpoken=true;await combatSay('cf12');}
    else {me_('breath',.42);await wait(.18);}
  }
  S.aid=null;mus.stop(.18);room.fade(.035,.28);
  // No second canned strike: the successful combat action is what cracks
  // the Captain's armour and leaves him on the ground.
  fx('crack',{x:0,z:-1.1,g:.91,mode:'poi',wet:.26});await wait(.22);
  fx('fall',{x:0,z:-1.6,g:1.12,mode:'poi'});await wait(.62);
  room.stop(.42);await wait(.34);
}});


// ------------------------------------------------------------------ 10. the choice, and what it costs
SC.push({name:'Little brother',need:()=>[...V(/^e[1-57]$/,/^h[1-5]$/,/^n[1-7]$/,'z1',/^c[1-6]$/,'x0','x4',/^nf_rec_/,/^nf_finn_/,/^nf_charlie_/,/^nf_choose_/,/^nf_hand_/,/^nf_run_/,/^n3f_hand_/,'n3f_run_radio','nl_evidence'),'tapeon','tapehiss','mdark','vault','breath','chain','clunk','siren','quad','wind','crunch','pour','whistle','mbox','heart','glass','bell2','cab','bar','ok'],async go(){
  PB.setRoom(1.8,.4,2800,.03);put(0,0);
  let room=play('vault',{mode:'bed',loop:true,g:.065}),alarm=null;
  const c={x:.26,z:-1.35,g:1.22,wet:.07};
  // Lara's last advice pays off. Without any score, it is the two breaths
  // and a slight movement of the chain that permit the human recognition.
  fx('breath',{...c,g:.81,rate:.8});await wait(.83);
  me_('breath',.28);await wait(.36);
  await say('e1',c,{gap:.21});fx('clunk',{...c,g:.35});fx('chain',{...c,g:.22});await wait(.36);
  await say('e2',c,{gap:.72});await say('e3',null,{gap:.62});await say('e4',c,{gap:.95});
  await say('nf_rec_tape',null,{gap:.08});await say('nf_rec_ask',c,{gap:.55});
  await say('nf_rec_who',null,{gap:.95});await say('nf_rec_no',c,{gap:.18});
  // Finn and Charlie both offer a concrete way out. Their goals are very
  // different: extract evidence versus extract his brother. Neither route
  // is labelled the correct one, and the decision itself is untimed.
  alarm=play('siren',{x:-8,z:10,y:5,g:.32,ref:5,wet:.58,loop:true});
  await say('e5',null,{gap:.05});await say('nf_finn_motor',null,{gap:.10});
  await say('nf_charlie_stair',c,{gap:.16});
  fx('clunk',{fix:true,x:-.58,z:-.42,g:.30,wet:.06});await wait(.14);
  await say('nf_choose_tape',null,{gap:.08});
  await say('nf_charlie_leave',c,{gap:.75});
  room.fade(.025,.28);alarm.fade(.11,.32);
  S.aid='e7';await say('e7',{fix:true,x:.14,z:.65,g:1.35,wet:.07},{skip:false,gap:.16});
  mode('choice',["Take Charlie's hand",'Take the tape and run']);me_('ok',.17);
  const p=await chosen();mode('none');S.aid=null;caption('');
  const hand=S.hand=p.k==='L';
  if(hand){
    await say('nf_hand_trust',null,{gap:.08});
    await say('nf_hand_hold',{fix:true,x:-.47,z:-.34,g:1.18,wet:.07},{gap:.08});
    await strides(3,{surface:'stone',beside:{x:-.8,z:-.5}});
    await say('h1',{fix:true,x:-.66,z:-.54,g:1.1,wet:.09},{gap:.05});
  }else{
    await say('nf_run_reason',null,{gap:.12});
    fx('glass',{fix:true,x:.5,z:-.8,g:.51});await wait(.16);
    await say('n1',{x:0,z:2.2,g:1.62,ref:5,wet:.56},{gap:.24});
  }
  // The decision immediately leads into the interactive consequence. No
  // recap of previous choices delays the escape while the alarm is active.
  if(epicFinalEscape){
    alarm.stop(.22);room.stop(.25);await epicFinalEscape(hand);
    ticks.clear();silence(.25);await wait(.30);put(0,0);PB.map=null;
  }else {alarm.stop(.5);room.stop(.4);await wait(.4);}
  // Ward evidence stays in the story, but let the branch consequence arrive
  // before its coda. That reflection has different meaning after trust or after
  // discovering what the tape actually contains.
  if(hand){
    PB.setRoom(.9,.27,3200,.025);room=play('vault',{mode:'bed',loop:true,g:.06});
    const w={fix:true,x:-.53,z:-.52,g:1.14,wet:.06};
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
    if(epicWardCoda)await epicWardCoda();fx('crunch',{fix:true,x:.3,y:-1.3,z:-.3,g:.45});await wait(.35);
    await say('h3',null,{gap:.38});await say('h4',w,{gap:.10});
    fx('pour',{fix:true,x:-.44,z:-.69,g:.69,wet:.06});await wait(.55);
    // Quiet whistle carries the remembered association without proving
    // whether Charlie offers rescue, control, or both.
    const whistle=play('whistle',{fix:true,x:-.82,z:-.42,g:.23,ref:3,wet:.07,mode:'poi'});
    await wait(Math.min(whistle.dur,1.30));whistle.stop(.22);await wait(.17);
    await say('nf_hand_water',null,{gap:.06});await say('nf_hand_just',w,{gap:.24});
    await say('nf_hand_before',null,{gap:.42});await say('h5',{...w,x:-.42,z:-.32},{gap:.44});
    room.fade(.018,.38);room.stop(.40);await wait(.56);
  }else{
    PB.setRoom(.5,.1,5000,.03);room=play('wind',{mode:'bed',loop:true,g:.12});
    // Finn's dispatched motor is now a real vehicle. The radio voice has
    // led us here, but the rider arrives separately at exactly this point.
    const quad=play('quad',{loop:true,x:2,z:-8,g:.57,ref:4,wet:.06});
    const qStart=now();const drive=tick(()=>{const t=clamp((now()-qStart)/1.2,0,1);quad.x=2*(1-t);quad.z=-8+7.25*t;});
    await wait(.30);await say('n2',{x:1,z:-2.4,g:1.4,wet:.07},{gap:.05});drive();
    quad.fix=true;quad.x=0;quad.y=-.8;quad.z=-.5;quad.fade(.26,.38);
    const f={fix:true,x:.1,z:-.95,g:1.23,wet:.05};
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
    await say('nf_run_listen',null,{gap:.12});me_('tapeon',.42);
    const hiss=play('tapehiss',{fix:true,x:.02,z:-.48,g:.28,wet:.02,mode:'poi',loop:true});
    quad.fade(.16,.35);await wait(2.6);hiss.stop(.25);await wait(.65);
    await say('n5',null,{gap:.68});await say('n6',f,{gap:.21});
    if(epicWardCoda)await epicWardCoda();
    // The original tape is still blank. Other independent records are not
    // magically erased by that reveal; reward the actual work without solving
    // the mystery of Finn's lie or inventing an alternate ending.
    const evidence=store.get('epic.registerRubbing',false)||store.get('epic.registerDuplicate',false)||store.get('epic.wardWitness',false)||store.get('epic.capsuleDecoded',false)||store.get('epic.wardRecord','')==='keep';
    if(evidence&&L.nl_evidence&&PB.index.v_nl_evidence)await say('nl_evidence',null,{gap:.25});
    else await say('nf_run_finn',f,{gap:.25});
    quad.fade(.10,.44);await wait(.34);
    await say('n7',{fix:true,x:.42,z:-.12,g:1.12,wet:.02},{gap:.62});
    quad.stop(.37);room.stop(.39);await wait(.61);
    // The water association recurs where there is no visible explanation.
    // This is a memory/invitation, not proof of a real drink or a third ending.
    fx('pour',{fix:true,x:.20,z:.55,g:.24,wet:.06});await wait(.52);
  }
  // The episode's familiar Mother sting remains untouched and unresolved.
  await say('z1',{fix:true,x:.12,z:.55,g:1.42,wet:.07},{skip:false,gap:.64});
  const endings=store.get('ends',[]),ending=hand?'hand':'run';
  if(!endings.includes(ending))store.set('ends',[...endings,ending]);
  me_('heart',.20);await wait(.78);silence(.28);await wait(.30);
  // Credits remain a distinct change of acoustic scene, with all original
  // credit lines and the conditional fourth tape, not an extra ending speech.
  PB.setRoom(.7,.2,4200,.015);play('mbox',{x:-2,z:-3,g:.65,mode:'poi',wet:.6});play('bar',{mode:'bed',loop:true,g:.21});play('mdark',{mode:'music',loop:true,g:.20});play('cab',{x:6,z:-5,loop:true,g:.19});
  const a={fix:true,x:-1.1,z:-.9},b={fix:true,x:1.1,z:-.9};
  await wait(.42);await say('c1',a,{gap:.04});await say('c2',b,{gap:.12});await say('c3',a,{gap:.10});await say('c4',b,{gap:.02});await say('c5',a,{gap:.24});await say('c6',null,{gap:.18});
  if(store.get('tapes',[]).length===3){silence(.6);await wait(.7);await say('x0',null,{gap:.28});await tape(4);}
  silence(1);await wait(1);
}});


// ------------------------------------------------------------------ Epic chapter registry
// Baseline indices 0-10 stay stable for the original scene interactions;
// the expanded episode uses a separately ordered route and separate pb3 saves.
const EPIC_ORDER=[]; const epicByAnchor=new Map();let epicFinalEscape=null,epicFinalEscapeNeed=null,epicWardCoda=null,epicWardCodaNeed=null;
const epicAPI={PB,SC,S,store,mode,held,take,registerMode,clearInput,say,bark,caption,uncap,play,fx,footstep,strides,me_,put,tick,wait,until,rel,acousticMap,navigateMap,routeCue,choose,clamp,rnd,pick,soft,pace,BOOTS,V,arena,FIGHTFX,combatSay,setConfirmGoal,confirmArrival};
for(const make of PB.epicParts||[]){const part=make(epicAPI);for(const ch of part.chapters||[]){if(!(ch.after>=0&&ch.after<=9)||typeof ch.go!=='function')throw Error('Invalid epic chapter '+ch.id);const id=SC.length;SC.push(ch);const list=epicByAnchor.get(ch.after)||[];list.push(id);epicByAnchor.set(ch.after,list);}
  if(part.finalEscape){epicFinalEscape=part.finalEscape;epicFinalEscapeNeed=part.finalEscapeNeed;}if(part.wardCoda){epicWardCoda=part.wardCoda;epicWardCodaNeed=part.wardCodaNeed;}}
if(epicFinalEscapeNeed||epicWardCodaNeed){const original=SC[10].need;SC[10].need=()=>[...original(),...(epicFinalEscapeNeed?.()||[]),...(epicWardCodaNeed?.()||[])];}
for(let i=0;i<11;i++)EPIC_ORDER.push(i,...(epicByAnchor.get(i)||[]));
const extraFoley={1:['ns_wind_shear'],2:['ns_relay_chatter'],5:['ns_pipe_drip'],15:['ns_pump_cavitation'],18:['ns_rope_tension'],10:['ns_rope_tension']};
for(const [i,sc] of SC.entries()){const prior=sc.need;sc.need=()=>[...prior(),'ns_survey_knock0','ns_survey_knock1','v_no_survey_hint','v_no_survey_empty','v_n5o_bearing_ahead','v_n5o_bearing_behind','v_n5o_bearing_left','v_n5o_bearing_right',...(extraFoley[i]||[])];}
PB.epicOrder=EPIC_ORDER;PB.epicChapters=SC.slice(11).map((v,i)=>({scene:i+11,id:v.id,name:v.name,after:v.after}));
// ------------------------------------------------------------------ running order
let generation = 0, busyStart = false, interruption = 0;
let lastFocus = null;
const levelKeys = ['master','ambience','music','guide','clarity','bearing'];
const levels = Object.fromEntries(levelKeys.map(k => [k, store.get(k, k==='master'?.8:(k==='clarity'||k==='bearing')?0:1)]));
PB.setLevels(levels);
async function run(from,practice=false) {
  const g = ++generation; PB.cancel(); S.finished = false; S.falls = 0; S.scene = from; S.practice=practice;
  if (from === 0) {if(!practice)PB.caseNotes?.reset();surveyHintAt=-999;for(const k of Object.keys(localStorage))if(k.startsWith('pbnight.epic.'))localStorage.removeItem(k); store.set('marketAid',false);store.set('marketRoute',null);store.set('marketService',false);store.set('arcadeBroadcast',false);store.set('slaterLead',false);S.freed = null; S.saved = true; store.set('freed', null); }
  S.replayTune = null; $('resume').disabled=false; $('error').hidden = true; $('error').textContent = ''; S.t0 = performance.now(); $('home').hidden = true; $('game').hidden = false; pause(false); $('game').focus(); document.body.classList.add('dark');
  try {
    const order=practice?[8]:EPIC_ORDER.slice(Math.max(0,EPIC_ORDER.indexOf(from)));
    for (let seq=0;seq<order.length;seq++) {const i=order[seq];
      if (g !== generation) return; S.scene = i; S.aid=S.side=S.sideNav=S.nav=S.replayTune=S.replayAction=S.goal=S.area=S.world=S.choiceKind=S.surveyLandmarks=null;surveyActive=false;surveyRevision++;surveyCursor=0;surveyLast=-99;surveyFacing=surveyOrigin=null;PB.map=null; if(!practice)store.set('at', i); me.x = me.z = me.h = 0; PB.tone(20000, .05); if(!practice){store.set('far',Math.max(i,store.get('far',0)));store.set('visited',[...new Set([...store.get('visited',[]),i])]);} mode('none'); caption(''); PB.musicVol(.5, .1); PB.duck(1, .1); PB.zoomOn = false; PB.zoom = 0;
      const names = [...new Set([...SC[i].need(),...STEP_CLIPS])]; let slow = setTimeout(() => { if(g===generation) $('cap').textContent = 'Loading ' + SC[i].name.toLowerCase(); }, 500);
      try { await need(names); } finally { clearTimeout(slow); } if(g!==generation)return;const next=order[seq+1];if(next!==undefined)PB.fetchAll([...new Set([...SC[next].need(),...STEP_CLIPS])]).catch(()=>{}); caption(''); await SC[i].go(); ticks.clear(); silence(.3); await wait(.35);
    }
    if(!practice)store.set('at',0); S.finished=true;home();
  } catch (e) {
    if (e instanceof PB.Stop || g !== generation) return;
    console.error(e); $('error').textContent = 'A local sound did not load. Choose Restart this scene.'; $('error').hidden=false;$('resume').disabled=true;pause(true);
  }
}
function pause(on) {
  if(!on&&!$('error').hidden)return;
  if(!on)PB.caseNotes?.stop();
  const was = $('game').classList.contains('paused'); clearInput();
  if (on && !was) lastFocus = document.activeElement;
  $('game').classList.toggle('paused', on); $('menu').hidden = !on; $('top').inert = on; $('pad').inert = on;
  if (!on) $('stall').hidden = true;
  if (PB.ctx) (on ? PB.ctx.suspend() : PB.resumeAudio()).catch(()=>{});
  if (on) {if(!was){$('case-panel').open=false;PB.caseNotes?.render(S.aid);}($('error').hidden ? $('resume') : $('again')).focus();}
  else if (was) { if(lastFocus?.isConnected && lastFocus !== $('pause')) lastFocus.focus(); else $('game').focus(); }
}
function home() {
  PB.caseNotes?.stop();generation++;PB.cancel();PB.map=null; $('unmute').pause();clearInput(); S.scene = -1; S.practice=false; S.replayTune = null; $('home').hidden = false; $('game').hidden = true; document.body.classList.remove('dark');
  const at = store.get('at', 0), far = store.get('far', 0), ends = store.get('ends', []);
  $('cont').hidden = !at; if (at) $('cont').textContent = 'Continue: ' + SC[at].name; $('begin').textContent = at ? 'Start over' : ends.length ? 'Play again' : 'Play';
  const visited=store.get('visited',[]);$('scenes').hidden=!visited.length; $('list').replaceChildren(...EPIC_ORDER.filter(i=>visited.includes(i)).map(i=>{const b=document.createElement('button');b.type='button';b.textContent=SC[i].name;b.onclick=()=>go(i);return b;}));
  const got = store.get('tapes', []), best = store.get('rings', 0);
  $('ends').textContent = [ends.length && ends.length + ' of 2 endings', got.length && got.length + ' of 3 hidden tapes',store.get('stories',[]).length&&store.get('stories',[]).length+' street discoveries', (store.get('discoveries',[])||[]).length&&((store.get('discoveries',[])||[]).length+' optional discoveries'), best > 1 && best + ' perfect blocks in a row'].filter(Boolean).join(', ');
  if(S.finished)$('begin').focus();
  const storedDiscoveries=store.get('discoveries',[]);const journal=(Array.isArray(storedDiscoveries)?storedDiscoveries:[]).filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.line==='string'&&L[x.line]&&PB.index['v_'+x.line]);
  $('discoveries').hidden=!journal.length;
  $('journal-summary').textContent='Discoveries · '+journal.length+' found';
  $('journal').replaceChildren(...journal.map(entry=>{const b=document.createElement('button');b.type='button';b.textContent=entry.title;b.onclick=()=>listenDiscovery(entry);return b;}));
  $('discovery-said').textContent='';
  $('tapes').hidden = !got.length; $('reel').replaceChildren(...[...got, ...(store.get('last', false) ? [4] : [])].map(n => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n === 4 ? 'The last tape' : 'Tape ' + n; b.onclick = () => listen(n); return b; }));
}
// Title utilities are audio too: stop calibration, comparisons, archive
// and unsatisfied play gestures on route loss. Never automatically move
// a headphone preview onto the phone speaker. Gameplay keeps its pause.
function haltTitleAudio(message) {
  ++generation;dispatchEvent(new Event('pb-stop-title-media'));
  PB.cancel(true);PB.me.x=PB.me.z=PB.me.h=0;$('unmute').pause();
  if(PB.ctx){PB.ctx.suspend().catch(()=>{});if(message)$('check-status').textContent=message;}
}
// The sound stopped without anyone pausing: show the pause menu instead of a silent, frozen scene.
PB.onStall = () => {
  if(document.hidden)return;
  if (S.scene >= 0) { if ($('game').classList.contains('paused')) return; console.warn('[PB-STALL] audio stopped in scene', S.scene, PB.ctx.state); $('stall').textContent = 'The sound was interrupted. Choose Resume when you are ready.'; pause(true); $('stall').hidden = false; return; }
  if(PB.busy()||[...PB.srcs].some(s=>!s.dead&&!s.stopping)){++interruption;haltTitleAudio('Sound interrupted. Select a title control to play it again.');}
};
// The app calls this when headphones are unplugged or drop out.
PB.onUnplug = () => { ++interruption;PB.caseNotes?.stop();if(S.scene<0){haltTitleAudio('Headphones disconnected. Reconnect them, then choose a sound or Play.');return;}if (!$('game').classList.contains('paused'))pause(true);else PB.ctx?.suspend().catch(()=>{}); $('stall').textContent = 'Your headphones were disconnected. Plug them back in, then choose Resume.'; $('stall').hidden = false; };
async function go(i,practice=false) {
  if (busyStart) return; PB.caseNotes?.stop();busyStart = true; const guard=interruption;const a = $('unmute'); a.play && a.play().catch(() => {});
  try { await PB.start(); if(guard!==interruption||document.hidden)return;$('game').focus(); run(i,practice); }
  catch(e) { $('ready').textContent = 'Audio could not start. Try Play again.'; console.error(e); }
  finally { busyStart = false; }
}
async function listen(n) {
  const g=++generation;try { await PB.start(); } catch (e) { $('said').textContent = 'Audio could not start. Try again.'; return; } if(g!==generation||document.hidden)return;PB.cancel(); try { await need(['v_x' + n, 'tapeon', 'tapehiss']); } catch(e) { if(e instanceof PB.Stop)return; throw e; } if(g!==generation)return; $('said').textContent = L['x' + n][1]; me_('tapeon', .5); const h = play('tapehiss', { fix: true, x: 0, z: -.7, g: .4, loop: true }), s = play('v_x' + n, { fix: true, x: 0, z: -.7, g: 1.2, ref: 3, mode: 'poi' });
  wait(s.dur + .3).then(() => h.stop(.2), () => {});
}
async function listenDiscovery(entry){
  if(S.scene>=0||!L[entry?.line]||!PB.index['v_'+entry.line])return;
  try{
    const g=++generation;await PB.start();if(g!==generation||document.hidden)return;PB.cancel();
    $('discovery-said').textContent='Loading discovered voice…';await need(['v_'+entry.line,'tapeon']);
    if(g!==generation)return;
    put(0,0);PB.setRoom(.6,.12,3200,.025);me_('tapeon',.28);await wait(.22);
    if(g!==generation)return;
    const line=L[entry.line];$('discovery-said').textContent=line[1];
    play('v_'+entry.line,{mode:'self',g:.95,wet:.02,invariant:true});
  }catch(e){if(!(e instanceof PB.Stop))$('discovery-said').textContent='Unable to replay the discovery. Try again.';}
}
for (const b of document.querySelectorAll('[name=diff]')) { b.checked = +b.value === S.diff; b.onchange = () => { S.diff = +b.value; store.set('diff', S.diff); }; }
for(const k of levelKeys){
  for(const slider of document.querySelectorAll('[data-level="'+k+'"]')) {
    const check=slider.type==='checkbox';if(check)slider.checked=!!levels[k];else slider.value=Math.round(levels[k]*100);
    slider.oninput=()=>{levels[k]=check?(slider.checked?1:0):+slider.value/100;store.set(k,levels[k]);PB.setLevels(levels);if(k==='master')PB.caseNotes?.setMaster(levels.master);for(const mirror of document.querySelectorAll('[data-level="'+k+'"]')){if(check)mirror.checked=slider.checked;else mirror.value=slider.value;}};
  }
}
$('audio-check').onclick = async () => {
  if(busyStart||S.scene>=0)return;
  const g=++generation; $('check-status').textContent = 'Checking sound…'; $('audio-check').disabled=true;
  try { await PB.start();if(g!==generation||document.hidden)return;PB.cancel(); put(0,0); PB.setRoom(.5,0); await need(['v_i3','v_i4']); if(g!==generation)return;
    for(const [id,x] of [['i3',-1.5],['i4',1.5]]) { const sound=play('v_'+id,{fix:true,x,z:-.1,g:1.2,mode:'poi',wet:0}); await wait(sound.dur+.45); }
    if(g===generation)$('check-status').textContent='If left and right were reversed, swap your headphones. Set a comfortable volume, then play.';
  } catch(e) { if(!(e instanceof PB.Stop))$('check-status').textContent='Sound check failed. Try again.'; }
  finally { $('audio-check').disabled=false; }
};
$('repeat').onclick = repeat; $('survey').onclick=survey;
const surveyButton=$('survey');setInterval(()=>{const hide=S.mode!=='walk'||!Array.isArray(S.surveyLandmarks)||!S.surveyLandmarks.length;if(surveyButton.hidden!==hide)surveyButton.hidden=hide;},250);
PB.go = go; PB.scenes = SC;
window.render_game_to_text = () => JSON.stringify({scene:S.scene,name:SC[S.scene]?.name||'Title screen',area:S.area||null,mode:S.mode,world:S.world||null,chapter:SC[S.scene]?.id||null,choiceKind:S.choiceKind||null,paused:$('game').classList.contains('paused'),caption:$('cap').textContent,falls:S.falls,controls:[...$('pad').querySelectorAll('button')].map(b=>b.textContent),audio:PB.ctx?.state||'not started'});
$('begin').onclick = () => go(0); $('practice-combat').onclick=()=>go(8,true); $('cont').onclick = () => go(store.get('at', 0));
$('pause').onclick=()=>pause(true);
$('resume').onclick=async()=>{const guard=interruption;PB.caseNotes?.stop();try{await PB.resumeAudio(3500);if(guard!==interruption||document.hidden){if($('game').classList.contains('paused'))PB.ctx?.suspend().catch(()=>{});return;}pause(false);$('unmute').play().catch(()=>{});}catch(e){$('stall').textContent='The sound is still interrupted. Try Resume again.';$('stall').hidden=false;}};
$('quit').onclick=async()=>{PB.caseNotes?.stop();try{await PB.resumeAudio(2500);}catch(e){location.reload();return;}home();$('unmute').pause();$('begin').focus();};
$('again').onclick=async()=>{const guard=interruption;PB.caseNotes?.stop();try{await PB.resumeAudio(2500);if(guard!==interruption||document.hidden){if($('game').classList.contains('paused'))PB.ctx?.suspend().catch(()=>{});return;}}catch(e){$('stall').hidden=false;return;}go(S.scene,S.practice);};
$('caps').checked = S.caps; $('caps').onchange = e => { S.caps = e.target.checked; store.set('caps', S.caps); if (!S.caps) caption(''); };
document.addEventListener('visibilitychange', () => { if (!document.hidden)return;++interruption;if(S.scene>=0)pause(true);else haltTitleAudio(''); });
addEventListener('contextmenu', e => { if (S.scene >= 0) e.preventDefault(); });
home();
// fetch the opening before anyone presses Play
PB.fetchAll([...new Set(SC[store.get('at', 0)].need())]).then(() => { $('ready').textContent = 'Sound ready'; }, () => { $('ready').textContent = 'The sound did not load. Close the app and open it again.'; });
}
