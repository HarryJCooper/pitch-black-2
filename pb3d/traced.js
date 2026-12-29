/* pb3d traced: plays echoes that were worked out ahead of time at a grid of points, while the listener walks and turns.
     const d=await PBTraced.open('hall.pbt');  await PBTraced.ready(ctx);  const p=new PBTraced.Player(ctx,d,{out,way});  source.connect(p.input);  p.listener(x,y,z);  // every frame
   Three layers, because no single one is right for all of an echo:
   - what arrives singly (the sound itself and its strongest bounces) is played as sounds in their own places. Their distance is worked out from where you are now, not from the grid, so nothing is mixed with a copy of itself a moment later. That mixing is what makes tone swim.
   - what arrives too thickly to tell apart is played by convolution, from the nearest points at once, each as loud as it is near.
   - the end of the echo belongs to the whole room and is shared (tail).
   Metres; x right, y up, z behind, in the room's own directions. pb3d turns it all with the head. */
'use strict';
const PBTraced=(()=>{
  const clamp=(v,a,b)=>v<a?a:v>b?b:v,hyp=Math.hypot,base=new URL('.',document.currentScript?.src||location.href);
  /* THE LOADER. The only thing here that knows how a place is stored. Whatever that turns out to be, it has to hand back:
     {rate, points:[{x,y,z}], at:[one for each point: {events:[{id,x,y,z,g:[lo,mid,hi]}], rest:[W,X,Y,Z], tail:1}], tail:[W,X,Y,Z] or nothing}
     events: x,y,z is where it seems to come from, mirrored in the walls. g is what is left at 250 Hz, 1 kHz and 4 kHz before distance. The same bounce has the same id at every point.
     rest: everything else that reaches the point, counted from the moment the sound is made. X, Y and Z are W times the direction it comes from. tail: how loud the shared end is there */
  async function open(u){const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return read(await r.arrayBuffer())}
  function read(b){const n=new Uint32Array(b,0,1)[0],h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),f=new Float32Array(b,4+n),four=([at,len])=>[0,1,2,3].map(k=>f.subarray(at+k*len,at+(k+1)*len));return{...h,at:h.at.map(p=>({...p,rest:four(p.rest)})),tail:h.tail&&four(h.tail)}}
  function write(d){let at=0;const all=[],put=q=>{const r=[at,q[0].length];for(const c of q){all.push(c);at+=c.length}return r},h={...d,at:d.at.map(p=>({...p,rest:put(p.rest)})),tail:d.tail&&put(d.tail)};let t=new TextEncoder().encode(JSON.stringify(h));if(t.length%4){const u=new Uint8Array(t.length+4-t.length%4).fill(32);u.set(t);t=u}
    const o=new ArrayBuffer(4+t.length+at*4);new Uint32Array(o,0,1)[0]=t.length;new Uint8Array(o,4).set(t);const f=new Float32Array(o,4+t.length);let i=0;for(const c of all){f.set(c,i);i+=c.length}return o}

  /* WHERE YOU ARE AMONG THE POINTS. No sound here, only numbers, so it can be tested by itself */
  class Field{
    /* way(a,b): how far it is to walk from one place to another, or Infinity. Without it every point counts as in plain view */
    constructor(d,{way,most=4}={}){this.d=d;this.way=way||((a,b)=>hyp(a.x-b.x,a.z-b.z));this.most=most;const ids=new Map;
      d.at.forEach((p,i)=>p.events.forEach(e=>{const q=d.points[i];let v=ids.get(e.id);if(!v)ids.set(e.id,v={id:e.id,by:[],loud:0});v.by.push({i,e});v.loud+=(e.g[1]/Math.max(1,hyp(e.x-q.x,e.y-q.y,e.z-q.z)))**2}));
      this.events=[...ids.values()].sort((a,b)=>b.loud-a.loud);
      /* how alike the rest is at two points. What is alike adds up as loudness and what isn't as power, and the blend has to be as loud as its parts either way */
      this.alike=new Map}
    same(i,j){if(i>j)[i,j]=[j,i];const k=i*65536+j;let v=this.alike.get(k);if(v===undefined){const a=this.d.at[i].rest[0],b=this.d.at[j].rest[0],n=Math.min(a.length,b.length);v=0;for(let q=0;q<n;q++)v+=a[q]*b[q];this.alike.set(k,v)}return v}
    /* [[point, share]...], shares adding up to 1. A point's share has gone to nothing by the time it stops being one of the nearest, so none drops out with a click.
       Near means near to walk to. A point whose walk is twice the straight line or more counts for nothing: that keeps one room out of the next (Chaitanya and others 2019) */
    near(p){const L=[];this.d.points.forEach((q,i)=>{const w=this.way(p,q),s=hyp(q.x-p.x,q.z-p.z);if(w<1e6)L.push({i,w:Math.max(w,.01),k:clamp((Math.max(s,.05)/Math.max(w,.05)-.5)/.5,0,1)})});L.sort((a,b)=>a.w-b.w);
      const some=L.filter(l=>l.k>0),U=some.length?some:L.slice(0,1).map(l=>({...l,k:1}));if(!U.length)return[];
      const R=U.length>this.most?U[this.most].w:U.at(-1).w*1.5;let sum=0;const o=[];for(const l of U.slice(0,this.most)){const v=((R-l.w)/(R*l.w))**2*l.k;if(v>0){o.push([l.i,v]);sum+=v}}
      if(!sum)return[[U[0].i,1]];for(const v of o)v[1]/=sum;return o}
    /* how loud to play the rest from each point */
    rest(N){let want=0,have=0;for(const [i,a] of N){want+=a*this.same(i,i);for(const [j,b] of N)have+=a*b*this.same(i,j)}const k=have>1e-12?Math.sqrt(want/have):0;return N.map(([i,a])=>[i,a*k])}
    /* where a single arrival comes from, and what is left of it. One that only some of the points can hear fades as you go from them to the others */
    single(N,v){let s=0,x=0,y=0,z=0;const g=[0,0,0];for(const {i,e} of v.by)for(const [j,a] of N)if(i===j){s+=a;x+=a*e.x;y+=a*e.y;z+=a*e.z;for(let b=0;b<3;b++)g[b]+=a*e.g[b]}return s?{x:x/s,y:y/s,z:z/s,g}:null}
    tail(N){let s=0;for(const [i,a] of N)s+=a*(this.d.at[i].tail??1)**2;return Math.sqrt(s)}
  }

  const added=new WeakMap,ready=ctx=>{let r=added.get(ctx);if(!r)added.set(ctx,r=Promise.all([PB3D.load(ctx),ctx.audioWorklet.addModule(new URL('traced-worklet.js',base))]));return r};
  const four=(ctx,v=1)=>{const g=ctx.createGain();g.gain.value=v;g.channelCount=4;g.channelCountMode='explicit';g.channelInterpretation='discrete';return g};

  /* THE PLAYER, one for each sound. heads: how many single arrivals get a measured head of their own. The rest of them share the eight places of a Bus */
  class Player{
    constructor(ctx,d,{out=ctx.destination,way,most=4,heads=7,bus}={}){this.ctx=ctx;this.f=new Field(d,{way,most});this.input=ctx.createGain();this.bus=bus||new Bus(ctx,out);this.own=!bus;const n=this.f.events.length;heads=Math.min(heads,n);
      this.taps=new AudioWorkletNode(ctx,'pb3d-traced',{numberOfInputs:1,numberOfOutputs:1+heads,outputChannelCount:[4,...Array(heads).fill(1)],channelCount:1,channelCountMode:'explicit',processorOptions:{n,heads}});this.input.connect(this.taps);this.taps.connect(this.bus.input,0);
      this.voices=[...Array(heads)].map((_,i)=>{const v=PB3D.create(ctx);v.echo.value=0;this.taps.connect(v.input,i+1);v.connect(out);return v});
      this.slots=[...Array(most+2)].map(()=>{const g=four(ctx,0);g.connect(this.bus.input);return{g,p:-1,c:null,idle:0}});this.first=true;
      if(d.tail){this.end=ctx.createGain();this.end.gain.value=0;this.input.connect(this.end);this.endc=this.pair(d.tail);this.end.connect(this.endc.in);this.endc.out.connect(this.bus.input)}}
    /* four channels need two of the browser's convolvers, which only do two each */
    pair(q){const c=this.ctx,out=c.createChannelMerger(4),i=c.createGain();for(const k of [0,2]){const b=c.createBuffer(2,q[k].length,this.f.d.rate);b.copyToChannel(q[k],0);b.copyToChannel(q[k+1],1);const v=c.createConvolver();v.normalize=false;v.buffer=b;i.connect(v);const s=c.createChannelSplitter(2);v.connect(s);s.connect(out,0,k);s.connect(out,1,k+1)}return{in:i,out}}
    /* a point is taken up while its share is still nothing, and only let go once it has been silent for a while */
    slot(p,keep){let s=this.slots.find(s=>s.p===p);if(s)return s;s=this.slots.filter(s=>!keep.has(s.p)&&(s.p<0||s.idle>=12)).sort((a,b)=>b.idle-a.idle)[0];if(!s)return null;if(s.c){this.input.disconnect(s.c.in);s.c.out.disconnect()}s.p=p;s.c=this.pair(this.f.d.at[p].rest);this.input.connect(s.c.in);s.c.out.connect(s.g);return s}
    /* where the listener's head is. Call it every frame */
    listener(x,y,z){const t=this.ctx.currentTime,f=this.f,N=f.near({x,y,z}),keep=new Set(N.map(n=>n[0])),want=new Map,glide=(a,v)=>this.first?a.setValueAtTime(v,t):a.setTargetAtTime(v,t,.03);
      for(const [i,a] of f.rest(N)){const s=this.slot(i,keep);if(s)want.set(s,a)}for(const s of this.slots){const a=want.get(s)||0;s.idle=a?0:s.idle+1;glide(s.g.gain,a)}
      const m=new Float32Array(4+6*f.events.length);m.set([t,x,y,z]);f.events.forEach((v,k)=>{const e=f.single(N,v),o=4+6*k;if(e){m.set([e.x,e.y,e.z,...e.g],o);v.at=e}else if(v.at)m.set([v.at.x,v.at.y,v.at.z],o);
        const h=this.voices[k];if(h&&v.at){h.positionX.value=v.at.x-x;h.positionY.value=v.at.y-y;h.positionZ.value=v.at.z-z}});this.taps.port.postMessage(m,[m.buffer]);
      if(this.end)glide(this.end.gain,f.tail(N));this.first=false;this.shares=N}
    stop(){this.taps.port.postMessage(0);for(const v of this.voices)v.disconnect();for(const s of this.slots){if(s.c)this.input.disconnect(s.c.in);s.g.disconnect()}this.endc?.out.disconnect();if(this.own)this.bus.stop()}
  }
  /* Four channels to two ears: eight places round the head, fixed to the room, each through a measured head. Every sound can share one of these.
     In the bass the eight add up as one wave, so each gets an eighth. Higher up they add as power, and pointing them less sharply keeps the sound off the wrong side: twice the W and 1.155 times the rest is the same power */
  class Bus{
    constructor(ctx,out){const g=this.input=four(ctx);this.voices=[];if(!out)return;const s=ctx.createChannelSplitter(4),k=Math.sqrt(1/3);g.connect(s);
      const c=[2,1.155,1.155,1.155].map((v,i)=>{const b=ctx.createBiquadFilter();b.type='highshelf';b.frequency.value=700;b.gain.value=20*Math.log10(v);s.connect(b,i);return b});
      for(const x of [-k,k])for(const y of [-k,k])for(const z of [-k,k]){const v=PB3D.create(ctx);v.echo.value=0;v.positionX.value=3*x;v.positionY.value=3*y;v.positionZ.value=3*z;[1,3*x,3*y,3*z].forEach((a,i)=>{const m=ctx.createGain();m.gain.value=a/8;c[i].connect(m);m.connect(v.input)});v.connect(out);this.voices.push(v)}}
    stop(){for(const v of this.voices)v.disconnect();this.input.disconnect()}
  }
  return{open,read,write,ready,Field,Player,Bus};
})();
globalThis.PBTraced=PBTraced;
