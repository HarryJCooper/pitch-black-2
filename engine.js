/* Pitch Black, episode two: sound engine.
   Every sound in the world has a position. Each one goes through an HRTF panner (the
   filter a real head and ears apply), a distance curve, an "is it behind me" filter and
   a shared stereo room. The listener never moves: the world turns around it. */
'use strict';
const PB = {};
{
const AC = window.AudioContext || window.webkitAudioContext;
let ctx, master, world, poi, self, music, worldLP, worldG, musLP, room, roomG, roomIn, ambientRoomIn, ambientRoomLP, ambientRoomGain, ambienceLevel, musicLevel;
const levels = { master: .8, ambience: 1, music: 1, clarity: 0 };
const raw = {}, buf = {}, waits = new Set(), srcs = new Set();
let run = 0;                                   // bumping this cancels every running scene
class Stop extends Error {}
const now = () => ctx.currentTime;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---- the player's body
const me = { x: 0, z: 0, h: 0 };
let musicSpeech, retiringRoom=null;
PB.focus = 0; PB.focusEnd = 0;
PB.zoom = 0;                                   // 0 open ears, 1 auditory zoom
function rel(x, z) {                           // world position to head position
  const dx = x - me.x, dz = z - me.z, c = Math.cos(me.h), s = Math.sin(me.h);
  const r = dx * c + dz * s, f = dx * s - dz * c;
  return { r, f, d: Math.hypot(dx, dz), a: Math.atan2(r, f) };
}

/* iOS can hold the audio system (a call, an alarm, Siri) so that resume() never settles.
   Nobody may wait on it for ever: it either runs, or fails after a few seconds. */
function resumeAudio(ms = 4000) {
  try { webkit.messageHandlers.playing.postMessage(1); } catch (e) {}   // lets the app hear about headphones being unplugged
  if (ctx.state === 'running') return Promise.resolve();
  let timer; const late = new Promise((ok, no) => { timer = setTimeout(() => ctx.state === 'running' ? ok() : no(new Error('Audio did not resume')), ms); });
  return Promise.race([ctx.resume(), late]).finally(() => clearTimeout(timer));
}
/* The whole game runs on the audio clock, so a clock that stops without a pause is a frozen game.
   Counts only time the page is really drawing, then tells the game, which shows its pause menu. */
let clockSeen = -1, clockStill = 0, clockWall = 0;
function watchClock() {
  const w = performance.now(), step = Math.min(100, w - clockWall); clockWall = w;
  if (!ctx) return;
  if (ctx.currentTime !== clockSeen) { clockSeen = ctx.currentTime; clockStill = 0; return; }
  if ((clockStill += step) < 1500) return;
  clockStill = 0; PB.onStall?.();
}
function start() {
  if (ctx) return resumeAudio();
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  ctx = PB.ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createDynamicsCompressor();
  master.threshold.value = -14; master.ratio.value = 5; master.attack.value = .004; master.release.value = .18;
  const out = PB.out = ctx.createGain(); out.gain.value = levels.master; master.connect(out);
  const lim = ctx.createWaveShaper(), cv = new Float32Array(2049);   // rounds off peaks so nothing can clip
  for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); cv[i] = Math.pow(10,-2.5/20) * Math.sign(x) * (a < .6 ? a : .6 + .36 * Math.tanh((a - .6) / .36)); }
  lim.curve = cv; out.connect(lim); lim.connect(ctx.destination); PB.end = lim;
  const bus = to => { const g = ctx.createGain(); g.connect(to); return g; };
  ambienceLevel = bus(master); ambienceLevel.gain.value = levels.ambience; worldG = bus(ambienceLevel); worldLP = ctx.createBiquadFilter(); worldLP.frequency.value = 20000; worldLP.connect(worldG);
  world = bus(worldLP); poi = bus(master); self = bus(master); musLP = ctx.createBiquadFilter(); musLP.frequency.value = 20000; musicLevel = bus(master); musicLevel.gain.value = levels.music; musLP.connect(musicLevel); musicSpeech=bus(musLP); musicSpeech.gain.value=1; music = bus(musicSpeech); music.gain.value = .5;
  roomIn = ctx.createGain();
  ambientRoomIn=ctx.createGain();ambientRoomLP=ctx.createBiquadFilter();ambientRoomLP.frequency.value=20000;
  ambientRoomGain=ctx.createGain();ambientRoomGain.gain.value=levels.ambience;
  ambientRoomIn.connect(ambientRoomLP);ambientRoomLP.connect(ambientRoomGain);ambientRoomGain.connect(roomIn);
  return resumeAudio();
}

/* A room is an impulse response: a few early echoes, each reaching one ear before the
   other, then a tail that is different in each ear. */
function setLevels(values) {
  for (const k of Object.keys(levels)) if (Number.isFinite(values[k])) levels[k] = clamp(values[k], 0, 1);
  if (ctx) for (const [node, k] of [[PB.out, "master"], [ambienceLevel, "ambience"], [musicLevel, "music"]]) node.gain.setTargetAtTime(levels[k], now(), .025);
}
function setRoom(secs, wet, dark = 4000, size = .02) {
  const sr = ctx.sampleRate, n = Math.floor(Math.max(.15, secs) * sr), b = ctx.createBuffer(2, n, sr);
  const L = b.getChannelData(0), R = b.getChannelData(1), a = Math.exp(-2 * Math.PI * dark / sr);
  // Consistent architectural signature on returning to exactly the same
  // acoustic space. Deterministic IR, not random reverb every doorway visit.
  // No extra retained impulse buffers on the phone.
  let rs=2166136261;for(const c of [sr,secs,dark,size].join('|'))rs=Math.imul(rs^c.charCodeAt(0),16777619)>>>0;
  const roomRandom=()=>{rs=(Math.imul(1664525,rs)+1013904223)>>>0;return rs/4294967296};
  let l = 0, r = 0;
  for (let i = 0; i < n; i++) {
    const e = Math.pow(1 - i / n, 2) * Math.exp(-4.6 * i / n) * Math.min(1, i / (size * sr * 2));
    l = l * a + (1 - a) * (roomRandom() * 2 - 1); r = r * a + (1 - a) * (roomRandom() * 2 - 1);
    L[i] = l * e; R[i] = r * e;
  }
  for (let k = 0; k < 7; k++) {
    const t = size * (1 + k * .8 + roomRandom() * .5), side = k % 2 ? 1 : -1, itd = .0005 * side, g = .5 * Math.pow(.72, k);
    const i = Math.floor(t * sr), j = Math.floor((t + itd) * sr);
    if (i < n) L[i] += g * (side < 0 ? 1 : .6); if (j < n && j > 0) R[j] += g * (side > 0 ? 1 : .6);
  }
  // Crossfade between spaces to preserve the preceding tail through an archway.
  const old=room, oldG=roomG, t=now();
  // A fast turn across zone boundaries cannot accumulate many long IRs.
  // Retain one previous tail, retire any older crossfade immediately.
  if(retiringRoom){const [n,g]=retiringRoom;try{roomIn.disconnect(n);n.disconnect();g.disconnect();}catch(e){}retiringRoom=null;}
  room=ctx.createConvolver();room.buffer=PBHRTF.room?.(ctx,secs,wet,dark,size)||b;roomG=ctx.createGain();roomG.connect(master);roomG.gain.value=old?0:wet;roomIn.connect(room);room.connect(roomG);
  if(old){
    roomG.gain.setTargetAtTime(wet,t,.12);oldG.gain.setTargetAtTime(0,t,.18);
    const retiring=[old,oldG];retiringRoom=retiring;
    setTimeout(()=>{try{roomIn.disconnect(old);old.disconnect();oldG.disconnect();}catch(e){}if(retiringRoom===retiring)retiringRoom=null;},1100);
  }

}

// ---- loading: everything downloads once, and is decoded only while a scene needs it
// Keep a bounded compressed cache. The offline app reads whole FLAC packs,
 // then copies encoded slices; retaining both indefinitely doubled storage in
 // WebKit's audio process. Resolved-only LRU eviction cannot cancel in-flight fetches.
const packs = new Map(), rawTouch = new Map();
let rawBytes=0,packBytes=0,cacheSerial=0,peakRawBytes=0,peakPackBytes=0,peakDecodedBytes=0,decodedTotal=0,peakSources=0;
let pinned=new Set();
const PACK_LIMIT=32*1024*1024, RAW_LIMIT=24*1024*1024;
function prunePacks(){
  const done=[...packs.entries()].filter(([,v])=>v.bytes>0).sort((a,b)=>a[1].last-b[1].last);
  while((packBytes>PACK_LIMIT||done.length>5)&&done.length>1){const [i,v]=done.shift();if(packs.get(i)===v){packs.delete(i);packBytes-=v.bytes;}}
}
function pruneRaw(){
  if(rawBytes<=RAW_LIMIT)return;
  const keys=[...rawTouch.entries()].filter(([n])=>!pinned.has(n)).sort((a,b)=>a[1]-b[1]);
  for(const [n] of keys){if(rawBytes<=RAW_LIMIT)break;if(raw[n]){rawBytes-=raw[n].byteLength;delete raw[n];}rawTouch.delete(n);}
}
// A real iOS memory warning may arrive while a scene is decoding. Keep
// every pinned slice and pending request; drop only recoverable caches.
// No live AudioBuffer, panner, filter or running sound is touched.
function trimIdleCompressed(){
  let released=0;
  for(const [i,v] of packs){if(!v.bytes)continue;packs.delete(i);packBytes-=v.bytes;released+=v.bytes;}
  for(const [n] of rawTouch){if(pinned.has(n))continue;const b=raw[n];if(b){rawBytes-=b.byteLength;released+=b.byteLength;delete raw[n];}rawTouch.delete(n);}
  return released;
}
PB.trimIdleCompressed=trimIdleCompressed;
async function getPack(i) {
  for (let t = 0; ; t++) {
    try { const r = await fetch('audio/scene' + (i + 1) + '.flac'); if (!r.ok) throw new Error(r.status); return await r.arrayBuffer(); }
    catch (e) { if (t > 2) throw e; await new Promise(r => setTimeout(r, 500 * (t + 1))); }
  }
}
function pack(i){
  let entry=packs.get(i);if(entry){entry.last=++cacheSerial;return entry.promise;}
  entry={last:++cacheSerial,bytes:0,promise:null};packs.set(i,entry);
  entry.promise=getPack(i).then(b=>{entry.bytes=b.byteLength;packBytes+=entry.bytes;peakPackBytes=Math.max(peakPackBytes,packBytes);prunePacks();return b;},e=>{if(packs.get(i)===entry)packs.delete(i);throw e;});
  return entry.promise;
}
async function fetchOne(n) {
  if(buf[n])return;
  if(raw[n]){rawTouch.set(n,++cacheSerial);return;}
  const at = PB.index[n]; if (!at) throw new Error('No such sound '+n);
  const p = await pack(at[0]);
  if(!raw[n]){raw[n]=p.slice(at[1],at[1]+at[2]);rawBytes+=raw[n].byteLength;peakRawBytes=Math.max(peakRawBytes,rawBytes);}
  rawTouch.set(n,++cacheSerial);pruneRaw();
}
// Variations keep the public/logical cue ID stable. A shared shuffled family
// (e.g. boots 0–4) includes every real take, and never repeats the exact
// waveform immediately. Unmapped timing/pitch cues and music play unchanged.
const variationState=new Map(), variationGroups=new Map();
let variantManifest=null;
function groups(){
  const current=PB.variations||{};
  if(current===variantManifest)return variationGroups;
  variantManifest=current;variationGroups.clear();variationState.clear();
  const family=new Map();
  for(const [base,alt] of Object.entries(current)){
    if(!PB.index[base]||!Array.isArray(alt)||!alt.length)continue;
    const valid=alt.filter(n=>PB.index[n]&&n!==base);if(!valid.length)continue;
    const key=valid.slice().sort().join('|');let g=family.get(key);
    if(!g){g={key,bases:[],alternatives:valid};family.set(key,g);}
    g.bases.push(base);variationGroups.set(base,g);
  }
  for(const g of family.values())g.pool=[...new Set([...g.bases,...g.alternatives])];
  return variationGroups;
}
function expandVariants(names){
  const g=groups(), q=new Set(names);
  for(const n of names)for(const a of (g.get(n)?.pool||[]))q.add(a);
  return [...q];
}
function selectTake(n,o={}){
  if(o.invariant)return n;
  const g=groups().get(n);if(!g)return n;
  const pool=g.pool.filter(a=>buf[a]);if(pool.length<2)return n;
  let state=variationState.get(g.key);
  if(!state){const bag=pool.filter(a=>a!==n);for(let j=bag.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[bag[j],bag[k]]=[bag[k],bag[j]];}state={last:n,bag};variationState.set(g.key,state);return n;}
  state.bag=state.bag.filter(a=>pool.includes(a));
  if(!state.bag.length){state.bag=[...pool];for(let j=state.bag.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[state.bag[j],state.bag[k]]=[state.bag[k],state.bag[j]];}}
  if(state.bag[0]===state.last){const j=state.bag.findIndex(a=>a!==state.last);if(j<0){state.bag=[...pool.filter(a=>a!==state.last)];}else [state.bag[0],state.bag[j]]=[state.bag[j],state.bag[0]];}
  const a=state.bag.shift()||n;state.last=a;return a;
}
PB.expandVariants=expandVariants;
async function fetchAll(names, prog) {
  const expanded=expandVariants(names);let done=0;const q=[...expanded];
  await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) { await fetchOne(q.shift()); prog && prog(++done / expanded.length); } }));
}
// Native lossless FLAC slices; optional permissively licensed libFLAC fallback for browsers with unavailable decoding.
function bounded(p,ms,label){let timer;return Promise.race([p,new Promise((_,no)=>timer=setTimeout(()=>no(new Error(label+' timed out')),ms))]).finally(()=>clearTimeout(timer));}
let useFallback=/Firefox\//.test(navigator.userAgent);
async function decode(n){if(!useFallback){try{return await bounded(new Promise((ok,no)=>ctx.decodeAudioData(raw[n].slice(0),ok,no)),3500,'Native FLAC decode '+n)}catch(e){useFallback=true}}return await PBFLAC.decode(ctx,raw[n]);}
async function need(names) {
  names=expandVariants(names); const keep=new Set(names),r=run; pinned=keep;
  // Previous scene has stopped its sources; old nodes retain any buffers still
  // fading, but the main cache need not hold them through the next decode.
  for(const k in buf)if(!keep.has(k)){decodedTotal-=buf[k].length*buf[k].numberOfChannels*4;delete buf[k];}
  await fetchAll(names);if(r!==run)throw new Stop();
  const q=names.filter(n=>!buf[n]);let cursor=0;
  await Promise.all(Array.from({length:Math.min(4,q.length)},async()=>{
    while(cursor<q.length){const n=q[cursor++];const b=await decode(n);if(r!==run)throw new Stop();if(!buf[n]){buf[n]=b;decodedTotal+=b.length*b.numberOfChannels*4;peakDecodedBytes=Math.max(peakDecodedBytes,decodedTotal);}}
  }));
  if(r!==run)throw new Stop();
  // Only undecoded future-prefetch slices benefit from the compressed copy;
  // currently decoded clips are already playable, so discard their duplicates.
  for(const n of keep){if(raw[n]){rawBytes-=raw[n].byteLength;delete raw[n];rawTouch.delete(n);}}
  pinned=new Set();pruneRaw();prunePacks();
}
function decodedBytes(){return decodedTotal;}
PB.memorySnapshot=()=>({rawBytes,packBytes,decodedBytes:decodedBytes(),peakRawBytes,peakPackBytes,peakDecodedBytes,packCount:packs.size,decodedClips:Object.keys(buf).length,activeSources:srcs.size,peakSources,hrtf:PBHRTF.selected});

/* A sound with a place in the world. mode: 'world' (muffled by the zoom), 'poi' (what the
   zoom is for), 'self' (in the player's own head, no panning), 'head' (fixed to the head). */
const CRITICAL=new Set(['mega','ball','ping','ep_train_pass','ns4_train_roll','ns4_pressure_high','ns4_chain_tension','ns5_water_steady','ns6_radio_carrier','ep_cross_signal','ep_water_rise','draft','husk','dial','ep_waterpump','whistle','ep_rope','swoop','charge','grab','rattle','bell0','bell1','bell2']);
class Src {
  constructor(n, o = {}) {
    Object.assign(this, { n, x: 0, z: 0, y: 0, g: 1, ref: 2.5, mode: 'world', wet: .25, rate: 1, loop: false, fix: false }, o);
    // A doorway tap receives the *same running signal* as its obscured
    // source, not another randomly selected/restarted buffer. Each path
    // keeps its own position, low-pass, gain and room send.
    const origin=this.routeFrom;
    if(origin&&(!origin.input||origin.dead||origin.stopping)){this.dur=0;this.dead=true;return;}
    const chosen=this.asset=origin?origin.asset:selectTake(n,o);const role=chosen.startsWith('v_')?PB.lines?.[chosen.slice(2)]?.[0]:null;
    this.trim=chosen.startsWith('v_')?PB.voiceTrim?.[chosen.slice(2)]??1:1;this.voiceRole=role;if(role&&!this.voiceLane)this.voiceLane=this.mode==='poi'?'direct':this.mode==='world'?'ambient':null;const b=origin?origin.s.buffer:buf[chosen]||buf[n]; if (!b) { console.warn('missing sound', n); this.dur = 0; return; }
    const sampleOffset=!this.loop&&Number.isFinite(o.offset)?clamp(o.offset,0,Math.max(0,b.duration-.02)):0;
    this.dur = (b.duration-sampleOffset) / this.rate;this.startedAt=ctx.currentTime;
    const s = this.s = origin?origin.s:ctx.createBufferSource();
    if(!origin){s.buffer=b;s.playbackRate.value=this.rate;}
    const P = PB.loops[chosen]||PB.loops[n];
    if (this.loop&&!origin) { s.loop = true; if (P) { s.loopStart = .12; s.loopEnd = .12 + P; } }
    this.vol = ctx.createGain();
    // Actor recordings remain clean originals. The acoustic channel carries
    // character: near earpiece, a far wall loudspeaker, or a physical tape.
    // Gentle band shaping is intentionally intelligible, never a telephone
    // effect on required left/right or combat cues.
    let input=origin?origin.input:s;
    if(!origin&&(role==='ear'||role==='tan'||role==='tape')){
      const hp=this.voiceHP=ctx.createBiquadFilter();hp.type='highpass';hp.Q.value=.55;
      hp.frequency.value=role==='tan'?180:role==='ear'?105:75;s.connect(hp);input=hp;
    }
    this.input=input;
    if (this.mode === 'self') { this.vol.gain.value = this.g*this.trim; input.connect(this.vol); this.vol.connect(self); this.tail(.5); }
    else if (this.mode === 'bed') { this.vol.gain.value = this.g; input.connect(this.vol); this.vol.connect(world); }
    else if (this.mode === 'music') { this.vol.gain.value = this.g; input.connect(this.vol); this.vol.connect(music); }
    else {
      this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .3;
      this.pan = PBHRTF.create(ctx,this); if(!this.pan){this.pan=ctx.createPanner();this.pan.panningModel='HRTF';this.pan.distanceModel='linear';this.pan.rolloffFactor=0;}
      input.connect(this.lp); this.lp.connect(this.vol); this.vol.connect(this.pan.input||this.pan); this.pan.connect(this.mode === 'poi' ? poi : world); this.tail(1);
      this.place(true);
    }
    const off = o.loop && P && !o.sync ? Math.random() * P : sampleOffset;
    if(origin){(origin.routeTaps ||= new Set()).add(this);}
    else {s.start(o.at || 0, off);s.onended=()=>this.dispose();}
    srcs.add(this);peakSources=Math.max(peakSources,srcs.size);
  }
  dispose(){
    if(this.dead)return;
    this.dead=true;srcs.delete(this);
    if(this.routeFrom){
      this.routeFrom.routeTaps?.delete(this);
      try{this.input.disconnect(this.lp);}catch(e){}
    }else{
      for(const tap of [...(this.routeTaps||[])])tap.dispose();
      for(const n of [this.s,this.voiceHP])try{n?.disconnect();}catch(e){}
    }
    for(const n of [this.lp,this.vol,this.pan,this.send])try{n?.disconnect();}catch(e){}
  }
  tail(k) { this.send = ctx.createGain(); this.send.gain.value = this.wet * k; (this.pan || this.vol).connect(this.send); this.send.connect(this.mode==='world'?ambientRoomIn:roomIn); }
  place(snap) {
    if(this.disposeAt!==undefined&&now()>=this.disposeAt){this.dispose();return;}
    if (!this.pan || this.dead || this.stopping) return;
    const p = this.fix ? { r: this.x, f: -this.z, d: Math.hypot(this.x, this.z), a: Math.atan2(this.x, -this.z) } : rel(this.x, this.z);
    const d = Math.hypot(p.d, this.y); this.d = d; this.a = p.a;
    let far=this.ref / (this.ref + Math.max(0, d - 1));
    // A line meant for the player still sounds far away (dull, with more room), but never drops below hearing.
    if(this.voiceLane==='script')far=Math.max(far,.46);
    let g = this.g * this.trim * (this.routeGain??1) * far, f = 20000 / (1 + d * .035);
    const back = clamp((Math.abs(p.a) - 1.5) / 1.4, 0, 1);          // behind you: duller and a touch quieter
    // HRTF already supplies spectral direction information. A moderate
    // redundant rear shade, not a second severe low-pass over the pinna.
    const measured=!!this.pan.profile;f *= 1 - (measured?.27:.42)*back;g*=1-(measured?.06:.10)*back;
    let occ=this.occ||0;
    // Sound through a solid wall is softer and darker, but is not silenced.
    // Doorway cues opt out; fixed-to-head controls and voices are unaffected.
    if(PB.map&&!this.fix&&!this.skipMap){if(snap||!this.mapAt||now()>this.mapAt){this.mapAt=now()+.18;this.wallOcc=PB.map.sight(me,this)?0:.72;}occ=Math.max(occ,this.wallOcc||0,this.mapOcc||0);}
    if(occ){f=Math.min(f,20000*Math.pow(.02,occ));g*=1-.60*occ;}
    // Listen is a directional search tool, not a hidden volume control for
    // an already addressed instruction. Preserve a speaking character's true
    // location, occlusion, distance and room; exempt only script/hint from
    // the extra artificial spotlight. Physical testimony still requires aim.
    const addressed = this.voiceLane==='script'||this.voiceLane==='hint';
    if (this.mode === 'poi' && (this.secret || (!addressed&&this.voiceRole!=='ear'))) {
      const beam = Math.exp(-Math.pow(p.a / .32, 2)); this.beam = beam;
      const z = PB.zoom; g *= (1 - z) + z * (.12 + 3.2 * beam); if (this.secret) g *= z * beam;
    }
    if(this.voiceLane==='ambient')g*=1-.83*PB.focus;
    if (this.loop && !(this.mode==='poi'&&CRITICAL.has(this.n)) && this.priority!=='critical') g *= 1 - .6 * PB.focus;                           // ambience steps back while someone speaks
    // very close sounds sit just off the head, never inside it
    const m = Math.max(d, .35), k = m < 1 && !this.pan.pb3d ? 1 / m : 1, t = now(), tc = snap ? 0 : .025;
    this.params ||= new Map();
    const set = (ap, v) => {
      const old=this.params.get(ap);
      if(!snap&&old!==undefined&&Math.abs(old-v)<=Math.max(.0005,Math.abs(v)*.0015))return;
      this.params.set(ap,v);
      if(snap)ap.value=v;else ap.setTargetAtTime(v,t,tc);
    };
    const X = p.r * k, Y = this.y * k, Z = -p.f * k;
    if (this.pan.positionX) { set(this.pan.positionX, X); set(this.pan.positionY, Y); set(this.pan.positionZ, Z || -.001); }
    else if(snap||!this.lastPos||Math.hypot(X-this.lastPos[0],Y-this.lastPos[1],Z-this.lastPos[2])>.003){
      // Measured FIR crossfade may briefly defer. Commit the coordinate
      // cache only when accepted, so a turn which stops is retried in place.
      if(this.pan.setPosition(X,Y,Z||-.001)!==false)this.lastPos=[X,Y,Z];
    }
    if(this.voiceRole==='ear')f=Math.min(f,6800);
    else if(this.voiceRole==='tan')f=Math.min(f,4800);
    else if(this.voiceRole==='tape')f=Math.min(f,6300);
    set(this.vol.gain, g); set(this.lp.frequency, clamp(f, 180, 20000));
    // Dry world already uses the adjustable environment bus. The wet return
    // is shared, so only its world-channel inputs receive the same intended
    // attenuation. Speech and navigational/gameplay cue depth survives
    // turning environment volume down; zoom leaves a small natural tail.
    const directVoice=this.voiceLane==='script'||this.voiceLane==='hint'||this.voiceLane==='direct';
    set(this.send.gain,this.wet*clamp(.35+d/12,.35,2.2)*(directVoice&&this.voiceRole!=='tan'?1-.42*levels.clarity:1));
  }
  stop(f = .08) {
    if (!this.s || this.dead || this.stopping) return;
    this.stopping=true;const t=now(),duration=Math.max(.005,f);
    try{this.vol.gain.cancelScheduledValues(t);this.vol.gain.setTargetAtTime(0,t,duration/3);
      if(this.routeFrom){this.disposeAt=t+duration*1.6+.02;}
      else this.s.stop(t+duration*1.6+.02);
    }catch(e){if(this.routeFrom)this.dispose();}
    for(const tap of [...(this.routeTaps||[])])tap.stop(duration);
    this.g=0;if(this.voiceRole)PB.onVoiceStop?.();
  }
  // Immediate cut is reserved for interrupted title audio. Shared doorway
  // taps must never stop their physical source unless the source itself is cut.
  cut() {
    if(!this.s||this.dead)return;this.stopping=true;this.g=0;const t=now();
    try{this.vol.gain.cancelScheduledValues(t);this.vol.gain.setValueAtTime(0,t);}catch(e){}
    if(this.routeFrom){this.dispose();return;}
    for(const tap of [...(this.routeTaps||[])])tap.cut();
    try{this.s.stop(t);}catch(e){}
  }
  fade(g, s = .5) { this.g = g; if (!this.pan && this.vol) this.vol.gain.setTargetAtTime(g, now(), s / 3); }
  speed(r, s = .1) { !this.routeFrom && this.s && this.s.playbackRate.setTargetAtTime(r, now(), s); }
}
const play = (n, o) => new Src(n, o);
function silence(f = .3) { for (const s of [...srcs]) s.stop(f); }
// Equal target and time-constant on an unchanged exponential do not alter
// its trajectory. Do not enqueue identical Web Audio events every display
// frame for an hour. Speech preparation writes through the same cache.
const busTargets=new WeakMap();
function busTarget(param,value,t,tc){
  const row=busTargets.get(param);
  if(row&&row.value===value&&row.tc===tc)return;
  param.setTargetAtTime(value,t,tc);
  if(row){row.value=value;row.tc=tc;}else busTargets.set(param,{value,tc});
}
function prepareSpeech(seconds=.12){if(!ctx)return;PB.focus=Math.max(PB.focus,.75);PB.focusEnd=Math.max(PB.focusEnd,now()+seconds);busTarget(worldG.gain,.44-.17*levels.clarity,now(),.034);busTarget(ambientRoomGain.gain,levels.ambience*(.44-.17*levels.clarity)*world.gain.value,now(),.034);busTarget(musicSpeech.gain,.53-.22*levels.clarity,now(),.034);}

// ---- time: scenes wait on the audio clock, so pausing the sound pauses the story
function wait(s) {
  const r = run;
  return new Promise((ok, no) => { waits.add({ t: now() + s, ok: () => run === r ? ok() : no(new Stop()), r }); });
}
function until(fn, max = 1e9) {
  const r = run;
  return new Promise((ok, no) => { waits.add({ fn, t: now() + max, ok: v => run === r ? ok(v) : no(new Stop()), r }); });
}
let last = 0, lastSpatial = -1; const ticks = new Set();
function frame() {
  requestAnimationFrame(frame); watchClock();
  if (!ctx || ctx.state !== 'running') return;
  const t = now(), dt = Math.min(.1, t - last); if (dt <= 0) return; last = t;
  for (const f of [...ticks]) f(dt, t);
  const z = PB.zoomOn ? 1 : 0; PB.zoom += clamp(z - PB.zoom, -dt * 4, dt * 4);
  PB.focus += clamp((t < PB.focusEnd ? 1 : 0) - PB.focus, -dt * 2.2, dt * 6);
  const worldTone=20000*Math.pow(420/20000,PB.zoom),worldFocus=(1-.45*PB.zoom)*(1-(.55+.19*levels.clarity)*PB.focus)*(1-.09*levels.clarity);
  busTarget(worldLP.frequency,worldTone,t,.03);
  busTarget(worldG.gain,worldFocus,t,.03);
  // One shared wet convolver, but a separate world send filter/fader before
  // it ensures ambience and zoom never erase close, positional cue depth.
  busTarget(ambientRoomLP.frequency,worldTone,t,.03);
  busTarget(ambientRoomGain.gain,levels.ambience*worldFocus*world.gain.value,t,.04);
  // Independent speech gain preserves the player fader and chapter score automation.
  busTarget(musicSpeech.gain,1-(.47+.24*levels.clarity)*PB.focus,t,PB.focus>0.25?.045:.12);
  // AudioParams smooth between updates. Keep game/input ticks at display rate;
  // 30Hz spatial updates avoid redundant HRTF convolution churn on A15.
  if(t-lastSpatial>=.029){lastSpatial=t;for(const s of srcs)s.place();}
  for (const w of [...waits]) {
    if (w.r !== run) { waits.delete(w); w.ok(); continue; }
    const hit = w.fn ? w.fn() : false;
    if (hit || t >= w.t) { waits.delete(w); w.ok(hit); }
  }
}
requestAnimationFrame(frame);
function cancel(immediate=false) { run++; pinned=new Set();pruneRaw(); variationState.clear(); for (const w of [...waits]) { waits.delete(w); w.ok(); } ticks.clear(); if(immediate){for(const s of [...srcs])s.cut();}else silence(.1); PB.zoomOn = false; PB.focusEnd = 0; PB.focus = 0; PB.map=null; }

Object.assign(PB, { start, resumeAudio, prepareSpeech, busy: () => waits.size > 0, setRoom, setLevels, need, fetchAll, play, silence, wait, until, cancel, Stop, me, rel, clamp, rnd, pick, ticks, srcs, now,
  mixSnapshot:()=>({voiceFocus:PB.focus,scoreVoiceGain:musicSpeech?.gain?.value??1,scoreSceneGain:music?.gain?.value??.5,playerMusic:levels.music,worldSpeechGain:worldG?.gain?.value??1,ambientWetGain:ambientRoomGain?.gain?.value??1,clarity:levels.clarity,renderTrimDb:-2.5}),
  // Diagnostic hash of actual sampled impulse data, computed only on explicit QA request.
  roomFingerprint:()=>{if(!room?.buffer)return null;let h=2166136261;for(let i=0;i<room.buffer.numberOfChannels;i++){const a=room.buffer.getChannelData(i);for(let j=0;j<a.length;j+=127)h=Math.imul(h^Math.round(a[j]*1000000),16777619)>>>0;}return {length:room.buffer.length,hash:h};},
  tone: (f, s = .4) => musLP.frequency.setTargetAtTime(f, now(), s / 3),              // closes or opens the music
  duck: (g, s = .4) => { world.gain.setTargetAtTime(g, now(), s / 3); }, musicVol: (g, s = .5) => music.gain.setTargetAtTime(g, now(), s / 3) });
}
