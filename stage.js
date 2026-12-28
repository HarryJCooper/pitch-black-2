/* What Streamer mode draws for Pitch Black 2. Everything is dark, and sound is the only light.
   Each real sound in the scene sends out a ring that shows whatever it touches.
   Everything here is read from the game as it plays; nothing is changed.
   To draw a new mechanic, add its mode to MECHANIC and a line for newcomers to NOTE.
   A mode that is missing still gets the hero, the walls, the voices and every sound around them. */
'use strict';
{
const TAU=Math.PI*2,S=PB.state,me=PB.me,clamp=PB.clamp||((v,a,b)=>Math.max(a,Math.min(b,v)));
const $=id=>document.getElementById(id);
const EMBER='#ff7044',GOLD='#ffbf6b',CREAM='#fff3df',BLACK='#09090d',COAT='#120d13';
let g=ST.g,w,h,cx,t=0,W=null;

// ------------------------------------------------------------------ where we are. [air, light, name of the light]
const PLACES={
  'In the dark':['#1c1016','255,112,68'],'The ride':['#2a1310','255,128,70'],'District Five':['#331419','255,140,80'],"Slater's arcade":['#2a1028','255,110,120'],
  'The Lantern House':['#2c1a10','255,184,96'],'The crypt':['#0b2224','96,206,190'],'The tune lock':['#1d1730','176,150,255'],'The vault':['#292012','244,200,120'],
  "Lara's lesson":['#331a0c','255,160,70'],'The captain':['#330d10','255,84,60'],'Little brother':['#2a1218','255,130,96'],
  'The Floodline':['#0d2030','110,180,230'],'The last train':['#152033','150,184,240'],'The listening post':['#142520','130,220,170'],'Register of the Lost':['#292010','232,204,150'],
  'The Drowned Works':['#0a2430','90,190,226'],'The Listening Chapel':['#20173a','186,160,255'],'Pressure Tunnels':['#2b190c','255,164,88'],'Broken Signal Tower':['#141d38','150,176,255'],'The Examination Ward':['#17261f','176,232,200']
};
let air='#1c1016',light='255,112,68';
const lit=a=>`rgba(${light},${clamp(a,0,1).toFixed(3)})`;

// ------------------------------------------------------------------ drawing
const paths=new Map(),path=d=>{let p=paths.get(d);if(!p)paths.set(d,p=new Path2D(d));return p;};
const fill=(col,d)=>{g.fillStyle=col;g.fill(path(d));};
const ink=(col,width,d)=>{g.strokeStyle=col;g.lineWidth=width;g.lineCap=g.lineJoin='round';g.stroke(path(d));};
const disc=(x,y,r,col)=>{g.beginPath();g.arc(x,y,Math.max(0,r),0,TAU);g.fillStyle=col;g.fill();};
const hoop=(x,y,r,col,width=2,from=0,to=TAU)=>{g.beginPath();g.arc(x,y,Math.max(0,r),from,to);g.strokeStyle=col;g.lineWidth=width;g.lineCap='round';g.stroke();};
const oval=(x,y,a,b,col,turn=0)=>{g.beginPath();g.ellipse(x,y,Math.max(0,a),Math.max(0,b),turn,0,TAU);g.fillStyle=col;g.fill();};
const box=(x,y,a,b,r,col,edge,width=2)=>{g.beginPath();g.roundRect(x,y,a,b,r);if(col){g.fillStyle=col;g.fill();}if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke();}};
const line=(col,width,...p)=>{g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.strokeStyle=col;g.lineWidth=width;g.lineCap=g.lineJoin='round';g.stroke();};
const poly=(col,...p)=>{g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.closePath();g.fillStyle=col;g.fill();};
const at=(x,y,s,fn,turn=0,sx=s)=>{g.save();g.translate(x,y);if(turn)g.rotate(turn);g.scale(sx,s);try{fn();}finally{g.restore();}};
const faded=(a,fn)=>{g.save();g.globalAlpha*=clamp(a,0,1);try{fn();}finally{g.restore();}};
const glows=new Map();
function glow(x,y,r,rgb,a){
  if(a<=.01||r<1)return;
  let c=glows.get(rgb);
  if(!c){
    c=document.createElement('canvas');c.width=c.height=128;const k=c.getContext('2d'),q=k.createRadialGradient(64,64,0,64,64,64);
    for(const [at,v] of [[0,1],[.2,.55],[.5,.16],[1,0]])q.addColorStop(at,`rgba(${rgb},${v})`);
    k.fillStyle=q;k.fillRect(0,0,128,128);glows.set(rgb,c);
  }
  g.save();g.globalCompositeOperation='lighter';g.globalAlpha=clamp(a,0,1);g.drawImage(c,x-r,y-r,r*2,r*2);g.restore();
}
function words(text,x,y,px,col=CREAM,{plain,align='center',edge='#050407'}={}){
  g.font=plain?`700 ${px}px "Atkinson Hyperlegible",sans-serif`:`800 ${px}px "Big Shoulders Display",Impact,sans-serif`;
  g.textAlign=align;g.textBaseline='middle';
  if(edge){g.strokeStyle=edge;g.lineWidth=px*.22;g.lineJoin='round';g.strokeText(text,x,y);}
  g.fillStyle=col;g.fillText(text,x,y);
}
// A plain statement of how things stand: cover or hush, go or wait.
const signPx=()=>clamp(Math.min(w*.032,h*.05),20,40),signY=()=>(w<=760?142:84)+signPx()*.75,underSign=()=>signY()+signPx()*1.05;
let later=null;                             // words wait until the people are drawn, so nobody walks across them
function sign(text,good,y=signY()){
  if(later){later.push(()=>sign(text,good,y));return;}
  const px=signPx();g.font=`800 ${px}px "Big Shoulders Display",Impact,sans-serif`;
  const a=g.measureText(text).width+px*1.5;
  box(cx-a/2,y-px*.75,a,px*1.5,px*.2,good?'#ffbf6b':'#1b1013',good?null:EMBER,2);
  words(text,cx,y+px*.04,px,good?'#1b0d08':'#ffb79c',{edge:null});
}
const meter=(x,y,a,b,v,col,back='#2a1c20')=>{if(later){later.push(()=>meter(x,y,a,b,v,col,back));return;}box(x,y,a,b,b/2,back);if(v>.01)box(x,y,Math.max(b,a*clamp(v,0,1)),b,b/2,col);};
const on=k=>!!PB.held[k]||!!$('k'+k)?.classList.contains('on')||now-(pressed[k]||-9)<.22;
const label=k=>{const b=$('k'+k);return (b?.dataset.label||b?.textContent||'').replace(/[‹›<>←→]/g,'').trim();};
let now=0;const pressed={};

// ------------------------------------------------------------------ a camera behind the hero's shoulder
const cam={h:0,back:6,up:3,tilt:.36,f:1,y:.4,x:0,z:0,sin:0,cos:1};
const EYE=1.5;                              // ears are this far above the floor
let shotName='';
function aim(back,up,tilt,y=.4,f=1){
  const key=[back,up].join(),k=key===shotName?1:.08;shotName=key===shotName||Math.abs(cam.back-back)<.02?key:shotName;
  cam.back+=(back-cam.back)*k;cam.up+=(up-cam.up)*k;cam.tilt+=(tilt-cam.tilt)*k;cam.y+=(y-cam.y)*k;cam.f+=(f-cam.f)*k;
}
function look(dt){
  let d=(me.h-cam.h)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;
  const jump=Math.hypot(me.x-cam.x,me.z-cam.z)>3||Math.abs(d)>2.6;
  cam.h+=jump?d:d*Math.min(1,dt*9);cam.x+=(me.x-cam.x)*(jump?1:Math.min(1,dt*12));cam.z+=(me.z-cam.z)*(jump?1:Math.min(1,dt*12));
  cam.sin=Math.sin(cam.h);cam.cos=Math.cos(cam.h);cam.ct=Math.cos(cam.tilt);cam.st=Math.sin(cam.tilt);
  cam.F=Math.min(h*.92,w*.95)*cam.f;
}
// To the right of the hero, in front of the hero, and up from the ears.
function eye(right,fwd,up){
  const f=fwd+cam.back,y=up-cam.up,depth=f*cam.ct-y*cam.st;
  if(depth<.25)return null;
  const s=cam.F/depth;return [cx+right*s,h*cam.y-(f*cam.st+y*cam.ct)*s,s,depth];
}
const turnTo=(x,z)=>{const a=x-cam.x,b=z-cam.z;return [a*cam.cos+b*cam.sin,a*cam.sin-b*cam.cos];};
const world=(x,z,up)=>{const [r,f]=turnTo(x,z);return eye(r,f,up);};
// Where a sound is. Those that travel with the hero are nudged outwards so they can be seen.
function whereIs(s){
  if(!s.fix){const [r,f]=turnTo(s.x||0,s.z||0);return [r,f];}
  const r=s.x||0,f=-(s.z||0),d=Math.hypot(r,f);
  if(d<.05)return [0,1.5];
  const k=d<3?(1.35+d*.75)/d:1.2;return [r*k,f*k];
}

// ------------------------------------------------------------------ walls and floors, lit only by sound
let plan=null,planOf=null,planKey='';
function survey(rects){
  const inside=(x,z)=>rects.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d),walls=[],floor=[],seen=new Set();
  const put=(x,z)=>{const k=Math.round(x*20)+','+Math.round(z*20);if(!seen.has(k)){seen.add(k);walls.push(x,z);}};
  for(const [a,b,c,d] of rects){
    for(let x=a;x<=b+.01;x+=.5){if(!inside(x,c-.06))put(x,c);if(!inside(x,d+.06))put(x,d);}
    for(let z=c;z<=d+.01;z+=.5){if(!inside(a-.06,z))put(a,z);if(!inside(b+.06,z))put(b,z);}
    for(let x=Math.ceil(a);x<=b;x++)for(let z=Math.ceil(c);z<=d;z++){const k=x+'f'+z;if(!seen.has(k)){seen.add(k);floor.push(x,z);}}
  }
  return {walls,floor};
}
function lane(half,ahead=26,behind=7){
  const z=Math.round(me.z*2)/2,x=Math.round((me.x||0)*0);
  const key=[half,z,x].join();if(key!==planKey){planKey=key;planOf=null;plan=survey([[x-half,x+half,z-ahead,z+behind]]);}
}
function ground(){
  if(S.goal===undefined&&!PB.map)return;
}
const rings=[];
const ripple=(r,f,strength,rgb,speed=9)=>{                     // kept in world space, so they stay put when you turn
  rings.push({x:cam.x+r*cam.cos+f*cam.sin,z:cam.z+r*cam.sin-f*cam.cos,t:0,s:clamp(strength,.12,1.2),rgb:rgb||light,v:speed});
  if(rings.length>16)rings.shift();
};
const beacons=[];
function lightAt(x,z){
  const d0=Math.hypot(x-cam.x,z-cam.z);let a=.12+.34*Math.exp(-d0/5)+bright*.26*Math.exp(-d0/18);
  for(const r of rings){const d=Math.hypot(x-r.x,z-r.z)-r.t*r.v;if(d<.7&&d>-3.4)a+=r.s*(1-r.t/1.7)*(d>0?1-d/.7:Math.exp(d*.9));}
  for(const b of beacons){const d=(x-b.x)**2+(z-b.z)**2;if(d<36)a+=b.a*Math.exp(-d/9);}
  return a;
}
const BUCKETS=7;
function strokes(list,draw,rgb,max,width){
  const sets=Array.from({length:BUCKETS},()=>null);
  for(let i=0;i<list.length;i+=2){
    const x=list[i],z=list[i+1];if(Math.abs(x-cam.x)>27||Math.abs(z-cam.z)>27)continue;
    const a=lightAt(x,z);if(a<.03)continue;
    const [r,f]=turnTo(x,z);if(f<-cam.back+.5)continue;
    const b=Math.min(BUCKETS-1,Math.floor(Math.min(1,a)*BUCKETS));(sets[b]||=new Path2D());draw(sets[b],r,f);
  }
  g.lineCap='round';
  sets.forEach((p,i)=>{if(p){g.strokeStyle=`rgba(${rgb},${((i+.6)/BUCKETS*max).toFixed(3)})`;g.lineWidth=width;g.stroke(p);}});
}
let bright=0,tall=2.1;
function room(){
  if(!plan)return;
  strokes(plan.floor,(p,r,f)=>{const a=eye(r,f,-EYE);if(a){p.moveTo(a[0]-a[2]*.05,a[1]);p.lineTo(a[0]+a[2]*.05,a[1]);}},light,.85,Math.max(1.5,h*.0035));
  strokes(plan.walls,(p,r,f)=>{const a=eye(r,f,-EYE),b=eye(r,f,-EYE+tall);if(a&&b){p.moveTo(a[0],a[1]);p.lineTo(b[0],b[1]);}},light,.85,Math.max(1.5,h*.004));
}
let sky='',back=document.createElement('canvas');
function backdrop(){
  const key=[air,light,w,h,ST.d].join();
  if(key!==sky){
    sky=key;back.width=ST.canvas.width;back.height=ST.canvas.height;const k=back.getContext('2d');k.scale(ST.d,ST.d);
    k.fillStyle='#060509';k.fillRect(0,0,w,h);
    const q=k.createRadialGradient(cx,h*.26,0,cx,h*.26,Math.max(w,h)*.62);q.addColorStop(0,air);q.addColorStop(.55,air+'77');q.addColorStop(1,air+'00');k.fillStyle=q;k.fillRect(0,0,w,h);
    const v=k.createLinearGradient(0,h*.6,0,h);v.addColorStop(0,'#06050900');v.addColorStop(1,'#060509');k.fillStyle=v;k.fillRect(0,0,w,h);
  }
  g.drawImage(back,0,0,w,h);
}

// ------------------------------------------------------------------ people: dark coats with light on one edge. Feet at 0,0 and 180 tall
const lids=(y,col,r=7)=>{for(const s of [-1,1])ink(col,2.6,`M${s*9-r*.7} ${y}q${r*.7} ${r*.62} ${r*1.4} 0`);};
const FOLK={
  pro:{name:'You'},
  finn:{name:'Finn',hat(c){ink(c,4,'M-19 -150Q-18 -178 0 -178Q18 -178 19 -150');oval(-19,-148,5,8,c);oval(19,-148,5,8,c);}},
  lar:{name:'Lara',hat(c){fill('#2b1512','M-19 -148Q-24 -178 0 -177Q24 -178 19 -148Q24 -128 30 -112Q12 -122 15 -148Q0 -166 -15 -148Q-12 -124 -28 -112Q-24 -128 -19 -148Z');ink(c,3,'M-19 -148Q-24 -178 0 -177Q24 -178 19 -148');fill('#8c2f1d','M-20 -128Q0 -112 20 -128L16 -116Q0 -104 -16 -116Z');}},
  sla:{name:'Slater',hat(c){fill('#1c1118','M-19 -158Q-18 -181 2 -180Q21 -180 19 -158Z');ink(c,3,'M-28 -157H22');fill('#ffbf6b','M-8 -118L0 -112L8 -118V-106L0 -112L-8 -106Z');}},
  cha:{name:'Charlie',hat(c){ink(c,3,'M-18 -150Q-22 -180 4 -177Q22 -176 18 -150');ink('#c9513a',2.5,'M6 -160L14 -142');}},
  mask:{name:'The Captain',wide:1.22,hat(c){fill('#1f1a20','M-21 -128V-160Q-20 -184 0 -186Q20 -184 21 -160V-128L0 -118Z');ink(c,3,'M-21 -128V-160Q-20 -184 0 -186Q20 -184 21 -160V-128L0 -118ZM0 -186V-118');ink('#ff4a2e',4,'M-15 -150H-5M5 -150H15');for(const s of [-1,1])ink(c,3,`M${s*24} -108Q${s*50} -112 ${s*46} -84`);},blank:1},
  mum:{name:'Mother',hat(c){fill('#171019','M-34 -96Q-40 -186 0 -190Q40 -186 34 -96Q24 -112 21 -146Q18 -172 0 -172Q-18 -172 -21 -146Q-24 -112 -34 -96Z');ink(c,3,'M-34 -96Q-40 -186 0 -190Q40 -186 34 -96');}},
  w1:{name:'Warden',hat:helmet},w2:{name:'Warden',hat:helmet},guard:{name:'Warden',hat:helmet},
  bnc:{name:'Doorman',wide:1.32,hat(c){ink(c,3,'M-18 -152Q-18 -176 0 -176Q18 -176 18 -152');}},
  la:{name:'Lad',size:.78},lb:{name:'Lad',size:.74},
  v1:{name:'Candle seller',hat:shawl},v2:{name:'Mirror seller',hat:shawl},v3:{name:'Pie seller',hat:cap},seller:{name:'Seller',hat:shawl},
  pre:{name:'Preacher',hat(c){fill('#0d090d','M-34 -166H34V-172H18L14 -196H-14L-18 -172H-34Z');ink(c,2.5,'M-34 -167H34M-18 -172L-14 -196H14L18 -172');}},
  bel:{name:'Bell ringer',hat:shawl},courier:{name:'Courier',hat:cap},passer:{name:'Passer-by',hat:cap},
  archivist:{name:'Archivist',hat(c){for(const s of [-1,1])hoop(s*9,-148,7.5,c,2.4);ink(c,3,'M-17 -156Q-16 -177 0 -177Q16 -177 17 -156');}},
  husk:{name:'The man who drank the water',gaunt:1}
};
function helmet(c){fill('#1a161d','M-22 -152Q-22 -186 0 -186Q22 -186 22 -152L30 -146H-30Z');ink(c,3,'M-30 -147H30M-22 -152Q-22 -186 0 -186Q22 -186 22 -152');ink(c,2.5,'M0 -186V-194');}
function shawl(c){fill('#1d1118','M-28 -112Q-30 -182 0 -184Q30 -182 28 -112Q16 -130 18 -148Q14 -168 0 -168Q-14 -168 -18 -148Q-16 -130 -28 -112Z');ink(c,3,'M-28 -112Q-30 -182 0 -184Q30 -182 28 -112');}
function cap(c){fill('#1c1218','M-19 -156Q-18 -180 0 -180Q19 -180 19 -156Z');ink(c,3,'M-26 -155H18M-19 -156Q-18 -180 0 -180Q19 -180 19 -156');}
function body(id,{talk=0,rim=lit(.9),walk=0,low=0,arms,lean=0}={}){
  const f=FOLK[id]||{},k=f.wide||1;
  g.save();if(f.size)g.scale(f.size,f.size);if(lean)g.rotate(lean);if(low)g.scale(1,1-low*.34);
  if(f.gaunt){husk(talk,rim);g.restore();return;}
  const a=Math.sin(walk)*12;
  ink('#0c090d',13,`M-10 -48L${-11+a} -3M10 -48L${11-a} -3`);ink(rim,2,`M${-17+a} -3h12M${5-a} -3h12`);
  g.save();g.scale(k,1);
  fill(COAT,'M-33 -24Q-36 -104 -22 -122Q0 -130 22 -122Q36 -104 33 -24Q0 -14 -33 -24Z');ink(rim,3,'M-33 -24Q-36 -104 -22 -122M22 -122Q36 -104 33 -24');ink(lit(.25),2,'M0 -118V-20');
  g.restore();
  arms?.(rim);
  oval(0,-148,18,23,'#241519');oval(0,-147,15.5,20.5,talk>.05?'#7a4230':'#4b2a24');
  if(!f.blank){lids(-151,'#f7d2b4');if(talk>.05)oval(0,-135,5,1.5+talk*5,'#1a0907');else ink('#f7d2b4',2,'M-4 -135h8');}
  if(f.hat)f.hat(rim);else ink(rim,3,'M-18 -150Q-19 -176 0 -176Q19 -176 18 -150');
  g.restore();
}
function husk(talk,rim){
  const s=Math.sin(t*1.7)*4;
  ink('#152321',12,`M-8 -40Q-22 -20 -18 0M8 -40Q22 -22 14 0M-16 -96Q-44 -74 ${-38+s} -34M16 -96Q42 -78 ${40-s} -30`);
  fill('#101a19','M-20 -36Q-32 -96 -8 -118Q20 -116 24 -84Q24 -52 14 -34Z');ink(rim,3,'M-20 -36Q-32 -96 -8 -118Q20 -116 24 -84');for(let i=0;i<4;i++)ink(lit(.35),2,`M-14 ${-94+i*12}q14 7 28 0`);
  oval(4,-132,16,20,'#38524c',.12);lids(-134,'#0a1312',9);oval(5,-119,6,5+talk*7,'#07100f');for(let i=0;i<3;i++)disc(-4+i*8,-108+((t*36+i*17)%44),2,lit(.8));
}
// The hero, seen from behind, listening.
let stride=0,strideTo=0;
function hero(){
  const p=eye(0,0,-EYE);if(!p)return;
  const s=p[2]*1.74/180,q=S.mode==='epc-hunt'&&W?.crouch?1:0,lean=S.mode==='epc-span'?(W?.lean||0)*.4:0;
  oval(p[0],p[1],p[2]*.4,p[2]*.12,'#000000aa');
  const talk=speaking('pro');if(talk)glow(p[0],p[1]-150*s,p[2]*.9,'255,190,120',.4+talk*.3);
  at(p[0],p[1],s,()=>{
    if(q)g.scale(1,.68);if(lean)g.rotate(lean);
    const a=Math.sin(stride)*14,rim='#ff9a66';
    ink('#050406',15,`M-10 -50L-11 ${-4-Math.max(0,a)}M10 -50L11 ${-4-Math.max(0,-a)}`);
    fill('#0b080b','M-36 -20Q-38 -104 -24 -122Q0 -131 24 -122Q38 -104 36 -20Q18 -8 0 -16Q-18 -8 -36 -20Z');
    ink(rim,3.5,'M-36 -20Q-38 -104 -24 -122Q-12 -128 -8 -130');ink('#8f4630',2.5,'M36 -20Q38 -104 24 -122');ink('#3a1d18',2,'M0 -120V-18');
    oval(0,-149,19,23,'#0b080b');ink(rim,3.5,'M-19 -146Q-20 -173 0 -174Q14 -173 18 -158');
    ink(rim,3,'M-21 -148q-6 -3 -5 5q1 8 6 7M21 -148q6 -3 5 5q-1 8 -6 7');                     // ears
    const heard=.3+.7*bright;for(const k of [-1,1])for(let i=0;i<2;i++)faded(heard*(.7-i*.3),()=>hoop(k*20,-146,10+i*7,'#ffbf6b',2,k>0?-.8:Math.PI-.8,k>0?.8:Math.PI+.8));
    if(S.mode==='arena'&&(PB.held.G||W?.combat?.guard)){ink('#ffdfae',7,'M-34 -84Q0 -146 34 -84');}
  });
}

// ------------------------------------------------------------------ things, 100 across, standing on 0,0
const spin=v=>t*v;
const GLYPH={
  bell(c,a){const s=Math.sin(t*7)*a*.4;at(0,-88,1,()=>{fill('#2a1a12','M-34 74Q-26 60 -24 34Q-22 0 0 0Q22 0 24 34Q26 60 34 74Z');ink(c,4,'M-34 74Q-26 60 -24 34Q-22 0 0 0Q22 0 24 34Q26 60 34 74ZM0 0V-10');disc(Math.sin(t*7+.8)*a*12,82,8,c);},s);},
  water(c){for(let i=0;i<4;i++){const y=-14-i*17,k=(t*34+i*20)%40;ink(c,4,`M${-46+i*4} ${y}q12 ${-9+k*.1} 23 0t23 0t23 0t${20-i*8} 0`);}},
  drip(c){const y=-86+((t*90)%80);fill(c,`M0 ${y-12}q9 12 0 18q-9 -6 0 -18Z`);ink(c,3,'M-26 -3q26 9 52 0');},
  gear(c){at(0,-46,1,()=>{for(let i=0;i<8;i++)at(0,0,1,()=>box(-7,-46,14,18,3,c),i/8*TAU+spin(1.2));hoop(0,0,28,c,8);disc(0,0,8,c);});},
  valve(c){at(0,-50,1,()=>{hoop(0,0,34,c,7);for(let i=0;i<3;i++)at(0,0,1,()=>line(c,6,0,-34,0,34),i/3*Math.PI+spin(.8));disc(0,0,9,c);});},
  paper(c){for(const [x,r] of [[-14,-.2],[8,.12]])at(x,-46,1,()=>{box(-24,-36,48,64,3,'#241a17',c,3.5);for(let i=0;i<4;i++)line(c,2.5,-15,-22+i*12,15-(i%2)*8,-22+i*12);},r+Math.sin(t*5+x)*.04);},
  door(c){fill('#130d12','M-32 0V-84Q0 -112 32 -84V0Z');ink(c,4,'M-32 0V-84Q0 -112 32 -84V0ZM0 -98V0');disc(9,-44,4,c);disc(-9,-44,4,c);},
  clock(c){hoop(0,-52,36,c,6);at(0,-52,1,()=>line(c,5,0,0,0,-24),spin(1));at(0,-52,1,()=>line(c,5,0,0,0,-16),spin(.09));},
  chain(c){for(let i=0;i<5;i++)at(Math.sin(t*3+i*.6)*5,-12-i*20,1,()=>{g.beginPath();g.ellipse(0,0,i%2?5:11,13,0,0,TAU);g.strokeStyle=c;g.lineWidth=5;g.stroke();});},
  radio(c){box(-36,-54,72,54,8,'#1c1216',c,4);hoop(-14,-27,14,c,4);line(c,4,10,-38,26,-38);line(c,4,10,-26,26,-26);line(c,4,24,-54,38,-94);},
  tape(c){box(-44,-58,88,58,8,'#1c1216',c,4);for(const x of [-18,18])at(x,-30,1,()=>{hoop(0,0,12,c,4);for(let i=0;i<3;i++)at(0,0,1,()=>line(c,3,0,0,0,-11),i/3*TAU);},spin(2.4));},
  boots(c){for(const s of [-1,1])at(s*17,-18-Math.max(0,Math.sin(t*8+s*1.6))*14,1,()=>fill(c,'M-10 -34H8V-8Q22 -6 24 6H-10Z'),0,s);},
  coin(c){oval(0,-40,30*Math.abs(Math.cos(t*4))+3,30,c);hoop(0,-40,34,c,2);},
  glass(c){ink(c,4.5,'M-16 -84V-62Q-28 -54 -28 -40V-6H28V-40Q28 -54 16 -62V-84Z');fill(c,'M-24 -28H24V-10H-24Z');},
  fire(c){for(const [x,k] of [[-16,.7],[0,1],[16,.76]])at(x,0,k*(1+Math.sin(t*11+x)*.08),()=>fill(x?'#ff7044':'#ffbf6b','M0 0Q-24 -8 -20 -34Q-12 -44 -4 -78Q24 -44 20 -20Q14 0 0 0Z'));},
  wind(c){for(let i=0;i<4;i++){const k=((t*70+i*31)%60)-30;ink(c,4,`M${-50+k} ${-20-i*20}q22 -12 44 0t${36-i*6} -3`);}},
  key(c){hoop(-18,-44,14,c,6);line(c,6,-4,-44,38,-44);line(c,6,24,-44,24,-30);line(c,6,36,-44,36,-32);},
  knock(c){fill('#2a1712','M-20 -26Q-26 -62 -8 -64L22 -62Q32 -58 30 -34Q26 -18 6 -18Z');ink(c,4,'M-20 -26Q-26 -62 -8 -64L22 -62Q32 -58 30 -34Q26 -18 6 -18ZM-2 -62V-44M10 -62V-44M21 -60V-44');for(let i=0;i<3;i++)line(c,4,38+i*2,-60+i*18,52+i*2,-66+i*20);},
  train(c){fill('#101522','M-48 0V-74Q-46 -98 -20 -100H20Q46 -98 48 -74V0Z');ink(c,4,'M-48 0V-74Q-46 -98 -20 -100H20Q46 -98 48 -74V0Z');box(-34,-82,68,26,5,'#ffdf9a');for(const s of [-1,1])disc(s*30,-24,9,'#fff3df');},
  megapede(c){for(let i=6;i>=0;i--){const x=Math.sin(t*3+i*.8)*10+i*17-24,y=-24-Math.sin(t*4+i)*5;disc(x,y,17-i,'#1d1210');hoop(x,y,17-i,c,3);line(c,3,x-4,y+13,x-9+Math.sin(t*12+i)*5,y+27);line(c,3,x+4,y+13,x+9+Math.sin(t*12+i+2)*5,y+27);}},
  quad(c){for(const s of [-1,1]){disc(s*34,-18,18,'#0b090c');hoop(s*34,-18,17,c,5);}fill('#1d1116','M-44 -34Q-30 -52 0 -46L24 -70L44 -46L40 -28H-40Z');ink(c,4,'M-44 -34Q-30 -52 0 -46L24 -70M14 -76L34 -66M-44 -34H40');},
  cabinet(c){box(-30,-100,60,100,5,'#180f1a',c,4);box(-22,-84,44,34,3,Math.sin(t*6)>0?'#ff7f8c':'#ffbf6b');line(c,5,-20,-36,20,-36);},
  music(c){ink(c,5,'M-14 -14V-74L22 -82V-22');oval(-22,-13,10,7,c,-.4);oval(14,-21,10,7,c,-.4);},
  baton(c){line(c,9,-30,-10,30,-74);},stone(c){oval(0,-14,16,12,c);},crowd(c){for(const x of [-30,-8,16,36]){disc(x,-60-Math.abs(x)%7,8,c);ink(c,4,`M${x-11} -20Q${x-11} -48 ${x} -48Q${x+11} -48 ${x+11} -20`);}}
};
// What a sound is, for somebody who can see it but not hear it: a picture, and a word or two.
const KIND=[
  [/^(bell\d|bell|ep_bell_air|memorial_bell|valve_bell|clerk_bell)/,'bell','bell'],[/^(lw_drip|drip|ns_pipe_drip|chapel_drops)/,'drip','drip'],
  [/^(ep_flood|lw_crypt|ns5_water|ep_water_rise|fountain|last_water|ns3_sluice|pail)/,'water','water'],[/^(pipe_steam|vent_opening|ns4_pressure)/,'wind','steam'],
  [/^(ep_valve|valve_|intake|ns3_wheel|pipe_|grind)/,'valve','valve'],[/^(ep_archive_paper|paper_|graphite|lw_market_rustle|clerk_paper|book_|cloth|ward_bag)/,'paper','paper'],
  [/^(door|chapel_slide|lesson_door|ep_hatch|ns6_hatch|ns3_screen|ns3_shutter|ep_shutter|ward_gate|cistern_bolt|safe_release|roller|pass_cupboard)/,'door','door'],
  [/^(safe_clock|ward_clock|tick|ep_clockwork)/,'clock','ticking'],[/^(chain|ep_rope|ns4_chain|grab|key_bar|ns_rope)/,'chain','chain'],
  [/^(ep_comms|radio|ns6_radio|tower_panel|ns_relay)/,'radio','radio'],[/^(tape|cylinder|last_spool|last_play|last_case|mbox)/,'tape','tape'],
  [/^(boot\d|warden_turn|platform_step|slap)/,'boots','footsteps'],[/^(warden_keys|courier_keys|ns3_brass|safe_ring|safe_shim)/,'key','keys'],
  [/^(ping|ball|cabinet|cab$)/,'cabinet','arcade machine'],[/^(tray_token|coin|coins|lantern_token)/,'coin','coins'],[/^(glass|bottle|last_glass|medicine)/,'glass','glass'],
  [/^(fire|wick)/,'fire','fire'],[/^(wind|draft|ep_wind|tower_air|ns3_flag|ns_wind)/,'wind','draught'],[/^(cistern_knock|hatch_rap|tower_knock|worker_knock|chapel_tap|pass_tap|stone_names|ns_survey)/,'knock','knocking'],
  [/^(ep_train|ns4_train|ep_rail)/,'train','train'],[/^(mega|queen)/,'megapede','megapede'],[/^quad/,'quad','quad bike'],[/^(captain_whistle|whistle|chime|key_touch)/,'music','a tune'],
  [/^(ep_waterpump|ep_factory|toolbox|yard|crane|lw_cart|cart|works|ep_platform|lw_creak|creak|clunk|desk|tin_|queue)/,'gear','machinery'],[/^(lw_throw|bolt|pebble)/,'stone','a stone lands'],
  [/^(lw_market|market|bar$|applause)/,'crowd','a crowd'],[/^baton/,'baton','baton'],[/^siren|^ep_alarm|^last_alarm/,'bell','alarm']
];
const kinds=new Map(),kind=n=>{let k=kinds.get(n);if(k===undefined)kinds.set(n,k=KIND.find(([r])=>r.test(n))||null);return k;};

// ------------------------------------------------------------------ listening to the scene
let seen=new WeakSet(),things=new Map(),folk=new Map(),voice=null,trail=[],flash={},walls=0;
const speaking=who=>voice&&voice.who===who?.35+.65*Math.abs(Math.sin(t*10)*Math.sin(t*4.3+1)):0;
const live=n=>{for(const s of PB.srcs)if(!s.dead&&!s.stopping&&s.g>0&&(typeof n==='string'?s.n===n:n.test(s.n)))return s;return null;};
const recent=(n,within=.5)=>now-(flash[n]??-9)<within?1-(now-flash[n])/within:0;
function listen(dt){
  now=PB.now();voice=null;beacons.length=0;let loud=0;
  for(const s of PB.srcs){
    if(s.dead||s.stopping||!s.dur||s.startedAt>now)continue;
    const fresh=!seen.has(s);if(fresh){seen.add(s);flash[s.n]=now;}
    if(s.n.startsWith('v_')){
      const who=s.voiceRole||PB.lines[s.n.slice(2)]?.[0]||PB.lines[(s.asset||'').slice(2)]?.[0];if(!who||!s.g)continue;
      if(!voice||s.voiceLane==='script'||voice.s.startedAt<s.startedAt&&voice.s.voiceLane!=='script')voice={s,who};
      if(who==='pro'||who==='sys'||who==='ear'||who==='tan'||who==='tape'||s.radio||s.mode==='self')continue;
      const [r,f]=whereIs(s);folk.set(who,{who,r,f,x:s.x,z:s.z,fix:s.fix,seen:t,s});
      if(!s.said||t-s.said>.55){s.said=t;ripple(r,f,.42);}
      loud=Math.max(loud,.5);continue;
    }
    if(s.ownFoot){if(fresh){strideTo+=Math.PI;ripple(0,0,.34,'255,140,90',8);const p=[cam.x,cam.z,cam.h,strideTo/Math.PI%2?1:-1,t];trail.push(p);if(trail.length>9)trail.shift();}continue;}
    if(s.mode==='self'||s.mode==='bed'||s.mode==='music'||s.mode==='ear')continue;
    const k=kind(s.n);if(!k&&!fresh)continue;
    if(s.fix&&Math.hypot(s.x||0,s.z||0)<.25)continue;
    const [r,f]=whereIs(s),d=Math.hypot(r,f),force=clamp(s.g*(s.loop?.5:.95)/(1+Math.max(0,d-(s.ref||3))*.05),0,1.1);
    if(d<34){
      if(fresh)ripple(r,f,force*(s.loop?.5:1));
      else if(s.loop&&t-(s.rung||0)>1.5+(d%1)){s.rung=t;ripple(r,f,force*.42);}
      if(s.loop)beacons.push({x:cam.x+r*cam.cos+f*cam.sin,z:cam.z+r*cam.sin-f*cam.cos,a:force*.5});
    }
    if(!k||force<.03)continue;
    const id=k[1]+Math.round((s.fix?s.x||0:s.x)/1.5)+','+Math.round((s.z||0)/1.5)+(s.fix?'f':'');
    const old=things.get(id);if(!old||old.a<force||s.loop)things.set(id,{k,s,a:force,loop:s.loop,seen:t,born:old?.born??t,r,f});
    loud=Math.max(loud,force*.5);
  }
  bright+=(loud-bright)*Math.min(1,dt*(loud>bright?9:1.4));
  for(const [id,v] of things)if(t-v.seen>(v.loop?.35:1.5))things.delete(id);
  for(const [id,v] of folk)if(t-v.seen>4.5)folk.delete(id);
  for(const r of rings)r.t+=dt;while(rings.length&&rings[0].t>1.7)rings.shift();
  stride+=clamp(strideTo-stride,-dt*11,dt*11);
}
function drawRings(){
  for(const r of rings){
    const [a,f]=turnTo(r.x,r.z),R=.25+r.t*r.v,k=1-r.t/1.7;if(k<=0)continue;
    g.beginPath();let pen=false;for(let i=0;i<=40;i++){const p=eye(a+Math.cos(i/40*TAU)*R,f+Math.sin(i/40*TAU)*R,-EYE+.02);if(!p){pen=false;continue;}if(pen)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);pen=true;}
    g.strokeStyle=`rgba(${r.rgb},${(k*k*r.s*.62).toFixed(3)})`;g.lineWidth=1+3.5*k;g.stroke();
  }
}
const QUIET=/^(pong|dial|vault-ring|bells|crypt-sluice|listen|epA-(docket|valve|tune|bells|rail|footway)|epb-(classify|compare|pressure|balance|latch|knock|echo)|epc-(signal|catch)|epD-record)$/;
function cast(){
  const list=[],aside=(x,f)=>Math.abs(x)<1&&f>-.5&&f<4?(x<0?-1:1):x;       // nothing hides behind the hero
  for(const v of things.values())list.push({depth:v.f,draw(){
    const up=clamp((v.s.y||0)+(v.s.y>2?0:-EYE*.86),-EYE,3),p=eye(PB.map&&v.f>2.2?v.r:aside(v.r,v.f),v.f,up);if(!p||/^(boots|key|baton)$/.test(v.k[1])&&guards.some(q=>Math.hypot(q[0]-v.r,q[1]-v.f)<3.5))return;
    const age=v.loop?1:clamp(1.5-(t-v.seen),0,1),s=Math.min(p[2]*.0092,h*.0021),a=(.6+.4*clamp(v.a,0,1))*age;
    glow(p[0],p[1]-50*s,150*s,light,a*.42);
    faded(a,()=>{at(p[0],p[1],s,()=>GLYPH[v.k[1]](lit(1),clamp(v.a+.2,0,1)));if(p[2]>30)words(v.k[2],p[0],p[1]+15,clamp(p[2]*.17,13,20),`rgb(${light})`,{plain:1});});
  }});
  for(const v of folk.values()){
    if(v.fix===false||!v.fix){const q=turnTo(v.s.x??v.x,v.s.z??v.z);v.r=q[0];v.f=q[1];}
    if(guards.some(q=>Math.hypot(q[0]-v.r,q[1]-v.f)<2.5))continue;
    list.push({depth:v.f,draw(){person(v.who,aside(v.r,v.f),v.f,{a:clamp((4.5-(t-v.seen))*1.4,0,1),talk:speaking(v.who),name:1});}});
  }
  for(const q of guards)list.push({depth:q[1],draw(){person(q[2],q[0],q[1],q[3]);}});
  list.push({depth:0,draw:hero});
  list.sort((a,b)=>b.depth-a.depth).forEach(v=>v.draw());
}
let guards=[];
function person(who,r,f,{a=1,talk=0,name,...rest}={}){
  if(Math.hypot(r,f)<1.15){const k=1.15/(Math.hypot(r,f)||.01);r=r?r*k:.9;f=f?f*k:.7;}
  const p=eye(r,f,-EYE);if(!p)return;const s=p[2]*1.76/180;
  faded(a,()=>{
    glow(p[0],p[1]-110*s,150*s,rest.danger?'255,84,52':light,.3+talk*.4);
    oval(p[0],p[1],p[2]*.36,p[2]*.1,'#000000aa');
    at(p[0],p[1],s,()=>body(who,{talk,rim:rest.danger?'#ff7c56':lit(.95),...rest}));
    if(name&&FOLK[who]?.name)words(FOLK[who].name,p[0],p[1]-204*s,clamp(p[2]*.2,14,26),CREAM);
    if(rest.mark)words(rest.mark,p[0]+26*s,p[1]-206*s,clamp(p[2]*.4,22,54),GOLD);
  });
}
// Voices that come through a radio, a loudspeaker or a tape have no body in the room.
function badge(){
  const v=voice&&(voice.s.radio||/^(ear|tan|tape)$/.test(voice.who))?voice:null;if(!v)return;
  const r=clamp(h*.075,34,66),x=Math.max(r+16,cx-Math.min(w*.4,h*.75)),y=h*(h>w?.27:.34),talk=.4+.6*Math.abs(Math.sin(t*9)*Math.sin(t*3.7)),who=v.who==='ear'?'finn':v.who;
  for(let i=0;i<3;i++)hoop(x,y,r*(1.15+((t*.8+i/3)%1)*.8),lit(.5*(1-((t*.8+i/3)%1))*talk),3);
  disc(x,y,r,'#140d12');g.save();g.beginPath();g.arc(x,y,r-3,0,TAU);g.clip();
  if(v.who==='tan')at(x,y+r*.05,r/58,()=>{fill('#241a17','M-30 -12L22 -36V36L-30 12Z');ink(lit(1),5,'M-30 -12L22 -36V36L-30 12Z');});
  else if(v.who==='tape'||/^(tape)/.test(who))at(x,y+r*.5,r/56,()=>GLYPH.tape(lit(1)));
  else at(x,y+r*2.55,r/58,()=>body(who,{talk}));
  g.restore();hoop(x,y,r,lit(.9),3);
  words(v.who==='ear'?'Finn, by radio':v.who==='tan'?'Loudspeaker':v.who==='tape'?'On tape':(FOLK[who]?.name||''),x,y+r+17,clamp(h*.024,15,22),CREAM);
}

// ------------------------------------------------------------------ signs in the world
function pillar(x,z,text,col,strength=1){
  const a=world(x,z,-EYE),b=world(x,z,2.6);if(!a||!b)return;const wide=a[2]*.34;
  const q=g.createLinearGradient(0,b[1],0,a[1]);q.addColorStop(0,`rgba(${col},0)`);q.addColorStop(1,`rgba(${col},${.34*strength})`);poly(q,a[0]-wide,a[1],b[0]-wide*.6,b[1],b[0]+wide*.6,b[1],a[0]+wide,a[1]);
  g.beginPath();g.ellipse(a[0],a[1],a[2]*(.5+.06*Math.sin(t*3)),a[2]*.17,0,0,TAU);g.strokeStyle=`rgba(${col},${.8*strength})`;g.lineWidth=2.5;g.stroke();
  if(text&&a[2]>18)words(text,a[0],a[1]+a[2]*.28+8,clamp(a[2]*.18,14,20),`rgb(${col})`,{plain:1});
}
function trailMarks(){for(const [x,z,H,s,born] of trail){const k=1-(t-born)/5;if(k<=0)continue;const p=world(x+Math.cos(H)*s*.16,z+Math.sin(H)*s*.16,-EYE);if(p)oval(p[0],p[1],p[2]*.07,p[2]*.045,`rgba(255,150,96,${(k*.6).toFixed(2)})`);}}
function wayfinding(){
  if(!PB.map)return;
  for(const v of S.surveyLandmarks||[])if(!v.found&&S.goal&&Math.hypot(v.x-S.goal.x,v.z-S.goal.z)>1&&Math.hypot(v.x-me.x,v.z-me.z)<17)pillar(v.x,v.z,v.title||v.name,light,.55);
  if(S.goal)pillar(S.goal.x,S.goal.z,Math.hypot(S.goal.x-me.x,S.goal.z-me.z)<3?'this way':'',"255,191,107",1);
}

// ------------------------------------------------------------------ mechanics
const U=()=>Math.min(w*.36,h*(h<480?.26:.3));
const panel=(fn,y=h*(h>w?.42:h<480?.47:.44))=>at(cx,y,U()/100,fn);
const veil=a=>{g.fillStyle=`rgba(6,5,9,${a})`;g.fillRect(0,0,w,h);};
const dots=(n,done,y,col=GOLD)=>{const k=Math.min(24,180/n);for(let i=0;i<n;i++){const x=(i-(n-1)/2)*k;disc(x,y,6,i<done?col:'#3a262a');hoop(x,y,6,i<done?col:'#7a5a52',2);}};
const wheel=(x,y,r,turn,col,held)=>at(x,y,r/40,()=>{if(held)glow(0,0,86,light,.6);hoop(0,0,36,'#140c10',16);hoop(0,0,36,col,8);for(let i=0;i<4;i++)at(0,0,1,()=>line(col,7,0,-36,0,36),i/4*Math.PI);disc(0,0,11,col);},turn);
const turns={};
const roll=(id,v)=>turns[id]=(turns[id]||0)+v*frameTime;
let frameTime=.016;
function notes(seq,done,total,title){
  veil(.5);panel(()=>{
    words(title,0,-92,17,GOLD);
    for(let i=0;i<3;i++){
      const x=(i-1)*66,hot=Math.max(recent('chime'+i,.6),recent('key_touch'+i,.6)),high=70+i*18,col=['#ff7044','#ffbf6b','#fff3df'][i];
      if(hot)glow(x,18,110,['255,112,68','255,191,107','255,243,223'][i],hot*.8);
      box(x-17,50-high,34,high,9,hot>.05?col:'#21151b',col,3);words(['LOW','MIDDLE','HIGH'][i],x,68,12,col);
      if(hot)for(let k=0;k<3;k++)hoop(x,50-high,20+(1-hot)*46+k*10,`rgba(255,220,170,${(hot*.5).toFixed(2)})`,2);
    }
    if(total)dots(total,done,-68);
  });
}
function dial(target){
  veil(.55);const s=[...PB.srcs].filter(v=>v.n==='tick'&&v.fix&&v.priority==='critical').at(-1);
  if(s){dial.at=Math.atan2(s.x,-s.z);dial.seen=t;}
  const a=dial.at||0,set=W?.centered||W?.stopRingCentered,near=1-Math.min(1,Math.abs(a)/1.6);
  dial.show=(dial.show||0)+(a-(dial.show||0))*.2;
  panel(()=>{
    glow(0,0,150,'255,191,107',.15+near*.35+recent('tick',.12)*.3);
    disc(0,0,86,'#17100e');hoop(0,0,84,'#7d6033',6);
    at(0,0,1,()=>{for(let i=0;i<40;i++)at(0,0,1,()=>line(i%5?'#8a6c3c':'#ffdf9f',i%5?2:3.5,0,-74,0,i%5?-66:-60),i/40*TAU);disc(0,0,48,'#2a1f15');hoop(0,0,48,'#ffbf6b',4);for(let i=0;i<3;i++)at(0,0,1,()=>line('#ffbf6b',9,0,0,0,-38),i/3*TAU);poly(CREAM,-6,-58,6,-58,0,-74);},dial.show);
    poly(set?'#ffdf9f':'#ff7044',-9,-104,9,-104,0,-88);
    if(W?.pins!==undefined&&S.mode==='dial'){for(let i=0;i<3;i++)box(-42+i*30,96,22,12,5,i<W.pins?GOLD:'#33211f',GOLD,2);}
  },h*(h>w?.44:.52));
  sign(set?'LINED UP':'TURN UNTIL THE TICKING IS AHEAD',!!set);
}
function options(keys,names,icons=[]){
  veil(.42);const n=keys.length,wide=Math.min(w*.9/n,h*.44),high=Math.min(h*.36,wide*1.25),y=h*(h>w?.42:.44);
  keys.forEach((k,i)=>{
    const x=cx+(i-(n-1)/2)*wide,hot=on(k);
    if(hot)glow(x,y,wide*.9,'255,191,107',.5);
    const a=wide*.42,b=high/2;g.beginPath();g.moveTo(x-a,y+b);g.lineTo(x-a,y-b*.55);g.quadraticCurveTo(x,y-b*1.25,x+a,y-b*.55);g.lineTo(x+a,y+b);g.closePath();
    const q=g.createLinearGradient(0,y-b,0,y+b);q.addColorStop(0,hot?'#5a2a18':'#22141a');q.addColorStop(1,'#0d090d');g.fillStyle=q;g.fill();g.strokeStyle=hot?GOLD:lit(.75);g.lineWidth=hot?5:3;g.stroke();
    at(x,y-b*.02,wide/310,()=>icons[i]?icons[i]():words(keys.length===2?(i?'→':'←'):'LMR'[i]==='M'?'•':i?'→':'←',0,-28,60,lit(.9),{edge:null}));
    const px=clamp(wide*.085,14,26);g.font=`800 ${px}px "Big Shoulders Display",Impact,sans-serif`;let row='',rows=[];for(const v of (names[i]||'').split(' ')){if(row&&g.measureText(row+' '+v).width>wide*.72){rows.push(row);row=v;}else row=row?row+' '+v:v;}rows.push(row);rows.forEach((r,j)=>words(r,x,y+b*.46+(j-(rows.length-1)/2)*px*1.1,px,CREAM));
  });
}
const icon=(name,s=1)=>()=>at(0,8,s,()=>GLYPH[name](lit(1),.6));
const doorIcons=kind=>kind==='brothers'?[()=>{ink('#f7d2b4',16,'M-46 -10Q-14 -34 6 -26M46 -10Q14 -34 -6 -26');ink('#8c4b38',4,'M-10 -34V-16M0 -36V-14M10 -34V-16');},icon('tape',.8)]:kind==='ward-record'?[icon('paper',.8),icon('fire',.8)]:[];

const MECHANIC={
  walk(){aim(7.2,4.4,.46,.42);},
  choice(){aim(5,2.2,.24);options(['L','R'],[label('L'),label('R')],doorIcons(S.choiceKind));},
  listen(){aim(5,2.2,.24);veil(.35);panel(()=>{for(let i=0;i<4;i++){const k=(t*.35+i/4)%1;hoop(0,0,20+k*110,lit((1-k)*.8),3);}if(/cassette/.test(W?.phase)||/tape/i.test(label('Z')))at(0,34,1.1,()=>GLYPH.tape(GOLD));else{ink(CREAM,6,'M-18 6Q-30 -44 6 -46Q36 -42 24 -6Q16 8 12 24Q4 44 -10 32M-6 -8Q-10 -28 6 -28Q18 -24 8 -6');}words(label('Z'),0,84,19,GOLD);});},
  pong(){
    aim(1.35,1.5,.62,h>w?.55:.51,h>w?.72:.86);tall=0;
    const c=(x,z,y=-.62)=>eye(x,-z,y),a=c(-1.75,-4),b=c(1.75,-4),d=c(1.75,.25),e=c(-1.75,.25);if(!a||!d)return;
    poly('#241026',a[0],a[1],b[0],b[1],d[0],d[1],e[0],e[1]);line('#ff7f8c',4,e[0],e[1],a[0],a[1],b[0],b[1],d[0],d[1]);
    for(let i=1;i<4;i++){const p=c(-1.75,-i),q=c(1.75,-i);line('#ff7f8c33',2,p[0],p[1],q[0],q[1]);}
    for(const [k,s] of [['L',-1],['R',1]]){const p=c(s*1.31,-.18),hit=on(k);glow(p[0],p[1],p[2]*.8,'255,191,107',hit?.8:.15);at(p[0],p[1],p[2]*.006,()=>{fill(hit?GOLD:'#7c3a30','M-60 -12Q-30 -26 56 -8Q64 0 56 8Q-30 26 -60 12Z');ink(CREAM,4,'M-60 -12Q-30 -26 56 -8Q64 0 56 8Q-30 26 -60 12Z');},hit?s*-.45:s*.2,p[2]*.006*(s<0?1:-1));}
    const sl=c(0,-4.4,-.2);if(sl)at(sl[0],sl[1]+sl[2]*.35,sl[2]*.0085,()=>body('sla',{talk:speaking('sla'),rim:'#ff9aa4'}));
    const ball=live('ball');if(ball&&ball.fix!==true){const p=c(ball.x,ball.z,ball.y||-.5);if(p){(MECHANIC.pong.trail||=[]).push([p[0],p[1],p[2]]);const T=MECHANIC.pong.trail;while(T.length>14)T.shift();T.forEach((q,i)=>glow(q[0],q[1],q[2]*.3,'255,150,120',i/40));glow(p[0],p[1],p[2]*.75,'255,220,190',.9);disc(p[0],p[1],p[2]*.11,CREAM);}}else MECHANIC.pong.trail=[];
    const n=W?.score;if(n){const px=clamp(h*.11,40,86),dx=Math.min(w*.3,h*.5);words(n.you,cx-dx,h*.27,px,GOLD);words(n.him,cx+dx,h*.27,px,EMBER);words('YOU',cx-dx,h*.27+px*.68,px*.27,GOLD);words('SLATER',cx+dx,h*.27+px*.68,px*.27,EMBER);}
    if(W?.serve?.stage==='contact')sign('NOW',true);
  },
  nave(){
    aim(7.6,4.8,.48,.42);lane(9);tall=3;
    const cover=W?.ringing||W?.distracted||W?.throwing;bright=Math.max(bright,W?.ringing?1:0);
    for(let i=0;i<7;i++){const z=Math.floor(me.z/6)*6-i*6+6;for(const s of [-1,1]){const a=world(s*6.5,z,-EYE),b=world(s*6.5,z,3.4),c=world(0,z,5);if(!a||!b||!c)continue;const k=clamp(lightAt(s*6.5,z)*.9+(W?.ringing?.16:.04),0,.9);line(lit(k),a[2]*.12,a[0],a[1],b[0],b[1]);g.beginPath();g.moveTo(b[0],b[1]);g.quadraticCurveTo(b[0],c[1],c[0],c[1]-a[2]*.4);g.strokeStyle=lit(k*.8);g.lineWidth=a[2]*.07;g.stroke();}}
    for(const v of W?.guards||[]){const [r,f]=turnTo(v.x,v.z);if(f>-4&&f<30)guards.push([r,f,'guard',{danger:v.state==='suspicious',talk:speaking('w1')||speaking('w2'),walk:t*7,mark:v.state==='suspicious'?'!':v.state==='investigate'?'?':'',arms:c=>line('#ffdf9f',5,34,-86,50,-40)}]);}
    sign(W?.warned?'HEARD! STAND STILL':W?.ringing?'BELL RINGING: MOVE':W?.throwing||W?.distracted?'THEY ARE LOOKING AWAY: MOVE':'HUSH: STAND STILL',!!cover&&!W?.warned);
    for(let i=0;i<(W?.throws||0);i++)at(cx+(i-((W.throws-1)/2))*26,underSign()+10,.55,()=>GLYPH.stone(GOLD));
  },
  feet(){
    const run=W?.phase==='chase';aim(run?7.6:6.6,run?4.2:3.6,.42,.42);
    if(!PB.map){lane(run?2.6:4.5);tall=run?3:2.4;}
    const m=live('husk')||live('cistern_run');
    if(m&&m.g>0){const [r,f]=whereIs(m);guards.push([r,run?Math.max(f,-3.4):f,'husk',{danger:run||W?.listening,mark:W?.listening?'?':'',talk:run?.8:.2+.3*Math.sin(t*2)}]);}
    if(run&&W?.wind){const s=W.wind;for(let i=0;i<9;i++){const k=(t*1.7+i/9)%1,x=cx+s*w*(.46-k*.36),y=h*(.3+((i*37)%30)/100);ink(`rgba(210,255,245,${(Math.sin(k*Math.PI)*.8).toFixed(2)})`,3,`M${x} ${y}q${-s*22} ${-8} ${-s*46} 0`);}sign(s<0?'← AIR ON THE LEFT':'AIR ON THE RIGHT →',true);}
    else if(W?.listening)sign('HE IS LISTENING: STAND STILL',false);
    else if(run)sign('RUN',true);
    const y=h*(h>w?.6:.64),s=clamp(h*.0011,.55,1.1);
    for(const [k,d] of [['L',-1],['R',1]]){const hot=on(k);if(hot)glow(cx+d*90*s,y,90*s,light,.8);at(cx+d*88*s,y,s,()=>fill(hot?CREAM:lit(.4),'M-14 -46Q-20 -12 -12 6Q-12 30 0 32Q14 30 12 8Q22 -16 14 -46Q0 -58 -14 -46Z'),d*.12,s*d);}
  },
  'crypt-sluice'(){
    veil(.45);const n=W?.sluicePulls||0;panel(()=>{
      at(0,-4,1,()=>{for(let i=0;i<6;i++)at(0,0,1,()=>box(-9,-60,18,24,4,i<n?GOLD:'#29343a'),i/6*TAU);hoop(0,0,38,lit(1),8);disc(0,0,12,lit(1));},n*Math.PI/6);
      for(const [k,d] of [['L',-1],['R',1]]){const down=on(k)||W?.sluiceLast===k;at(d*84,48,1,()=>{line(lit(1),10,0,0,0,-86);disc(0,-90,14,on(k)?CREAM:EMBER);},d*(down?.5:-.1));}
      const level=58-n*7;fill(lit(.35),`M-130 ${92-level*.3}q32 ${-8} 65 0t65 0t65 0t65 0V110H-130Z`);});
  },
  bells(){notes(null,W?.notes||0,Math.max(W?.notes||0,W?.round===1?3:W?.round===2?4:5),W?.phase==='listen'?'LISTEN':'YOUR TURN');},
  dial(){dial();},'vault-ring'(){dial();},
  spar(){fight(W?.footwork);},arena(){fight(W?.combat);},
  'epA-docket'(){veil(.4);panel(()=>{at(0,60,1.5,()=>GLYPH.paper(CREAM));});},
  'epA-valve'(){
    veil(.45);const v=W?.valves||[];panel(()=>{for(let i=0;i<3;i++){
      const b=v.find(q=>q.side===i),k='LMR'[i],x=(i-1)*92,hot=on(k),p=b?b.settled?0:b.pressure:0;roll('v'+i,hot&&b&&!b.settled?3:0);
      ink(lit(.35),16,`M${x} 110V70M${x} -20V-110`);if(p>.01){const top=-26-p*70;for(let j=0;j<7;j++)ink(lit(.5+.4*Math.sin(t*20+j)),3,`M${x+(j-3)*4} -26Q${x+(j-3)*(10+p*8)} ${top} ${x+(j-3)*(16+p*13)} ${top+26+Math.sin(t*17+j)*8}`);}
      wheel(x,24,36,turns['v'+i]||0,!b?'#4a3a3c':b.settled?GOLD:lit(1),hot);if(b)words(b.settled?'SEALED':Math.round(p*100)+'%',x,86,14,b.settled?GOLD:CREAM);}});
  },
  'epA-rail'(){trains();},'epA-footway'(){trains(true);},
  'epA-tune'(){
    veil(.45);const c=W?.channel??1,k=W?.lock||0;turns.tune=(turns.tune??c)+(c-(turns.tune??c))*.2;panel(()=>{
      box(-130,-66,260,120,14,'#120e12',lit(.9),4);for(let i=0;i<27;i++){const x=-108+i*8.3;line(i%9===4?GOLD:lit(.4),i%9===4?4:2,x,-44,x,i%9===4?-20:-32);}
      const x=(turns.tune-1)*74.7;line(EMBER,5,x,-54,x,-8);let y=20;g.beginPath();for(let i=0;i<=120;i++){const q=-110+i*1.84,noise=Math.sin(i*3.1+t*50)*Math.sin(i*1.7+t*31);g.lineTo(q,y+noise*19*(1-k)+Math.sin(i*.35+t*8)*14*k);}g.strokeStyle=k>.5?GOLD:lit(.9);g.lineWidth=2.5;g.stroke();
      meter(-110,64,220,9,k,GOLD);words(k>.02?'HOLDING THE SIGNAL':'FIND THE WARDENS’ CHANNEL',0,90,14,CREAM);});
  },
  'epA-bells'(){notes(null,W?.answered||0,W?.pattern?.length||3,'PLAY IT BACK');},
  'epA-arch'(){
    aim(7,3,.32,.4);lane(4.5);tall=3;const b=live(/^boot\d$/);if(b){gd.x=b.x;gd.z=b.z;gd.t=t;}
    if(t-gd.t<3){const [r,f]=turnTo(gd.x,gd.z);guards.push([r,f,'guard',{walk:t*7,danger:!W?.safe}]);}
    sign(W?.patrolReturning?'HE IS COMING BACK: STOP':W?.safe?'HE IS FAR OFF: MOVE':'WAIT FOR HIM TO PASS',!!W?.safe&&!W?.patrolReturning);progress(W?.progress);
  },
  'epb-classify'(){options(['L','M','R'],['L','M','R'].map(label),[icon('paper',.8),icon('door',.7),icon('clock',.8)]);seal();},
  'epb-compare'(){options(['L','M','R'],['L','M','R'].map(label),[icon('paper',.8),icon('paper',.8),icon('paper',.8)]);},
  'epb-pressure'(){
    veil(.45);const p=W?.pressure||0,A=v=>Math.PI*(.75+v*1.5),good=p>=.46&&p<=.64;panel(()=>{hoop(0,0,82,'#2b2022',16,A(0),A(1));hoop(0,0,82,GOLD,16,A(.46),A(.64));if(good)glow(0,0,150,'255,191,107',.4);
      at(0,0,1,()=>{line(CREAM,6,0,0,66,0);},A(p));disc(0,0,12,CREAM);words(good?'HOLD IT THERE':p<.46?'TOO LOW: FILL':'TOO HIGH: DRAIN',0,56,17,good?GOLD:'#ffb79c');meter(-60,78,120,8,(W?.stable||0)/3.02,GOLD);});
  },
  'epb-balance'(){
    veil(.45);const s=W?.street??.5,l=W?.lower??.5;panel(()=>{for(const [v,x,n,k] of [[s,-72,'THE STREET ABOVE','L'],[l,72,'THE LOWER WORKS','R']]){box(x-38,-74,76,130,8,'#0f151a',lit(.8),4);const y=56-v*122;g.save();g.beginPath();g.roundRect(x-36,-72,72,126,7);g.clip();fill(lit(.55),`M${x-40} ${y}q20 ${Math.sin(t*4)*5} 40 0t40 0V60H${x-40}Z`);g.restore();if(on(k))glow(x,-10,100,light,.5);words(n,x,74,13,CREAM);}
      ink(lit(.5),10,'M-34 -50H34');wheel(0,-50,22,s*8,GOLD);meter(-100,94,200,9,W?.charge||0,GOLD);});
  },
  'epb-latch'(){veil(.45);const k=W?.tension||0,n=W?.notches||0;panel(()=>{line(lit(.8),7,-60,-96,60,-96);wheel(0,-86,18,k*4,lit(1));line(lit(1),6,-16,-86,-16,-40+k*70);line(lit(1),6,16,-86,16,50-k*70);box(-44,-40+k*70,56,38,6,'#2a1c16',GOLD,4);for(let i=0;i<3;i++)box(52,34-i*34,30,24,4,i<n?GOLD:'#2a1c20',GOLD,2);meter(-80,86,160,10,k,k>.85?EMBER:GOLD);words(W?.chainReady===false?'LET GO, THEN PULL AGAIN':'PULL',0,108,14,CREAM);});},
  'epb-knock'(){veil(.4);panel(()=>{at(0,80,1.9,()=>GLYPH.door(lit(1)));const k=Math.max(recent('chapel_tap0',.5),recent('chapel_tap1',.5));if(k)for(let i=0;i<3;i++)hoop(0,-10,20+(1-k)*60+i*12,`rgba(255,220,170,${k})`,3);dots(2,W?.knocks||0,106);});},
  'epb-echo'(){echo();},
  'epb-bearing'(){aim(5.5,2.6,.3);const p=W?.target;if(p){pillar(p.x,p.z,'the opening','255,191,107',.5+.5*Math.exp(-((W.angle||0)**2)*9));}const a=eye(0,.6,-1.2),b=eye(0,7,-1.2);if(a&&b)poly('rgba(255,243,223,.1)',a[0],a[1],b[0]-b[2]*1.3,b[1],b[0]+b[2]*1.3,b[1]);if(Math.abs(W?.angle??9)<.2)sign('FACING IT',true);},
  'epc-hunt'(){
    aim(7,3.7,.38,.4);lane(4.5);tall=2.5;if(W?.guardX!==undefined){const [r,f]=turnTo(W.guardX,-W.guardY);guards.push([r,f,'guard',{walk:t*7,danger:W.pursuit||W.alarm>.3,mark:W.pursuit?'!':W.search||W.notice?'?':'',talk:speaking('w1')||speaking('w2'),arms:c=>line('#ffdf9f',5,34,-86,50,-40)}]);
      const p=eye(r,f,-EYE);if(p&&!W.pursuit)glow(p[0],p[1],p[2]*2.2,'255,84,52',.18);}
    sign(W?.pursuit?'HE HEARD YOU':W?.recovering?'CATCH YOUR BREATH':W?.search?'HE IS CHECKING THE NOISE':W?.cover?'STEAM COVERS YOUR STEPS':W?.crouch?'CROUCHED: QUIET':'STANDING: LOUD',!!(W?.cover||W?.crouch||W?.search)&&!W?.pursuit);
    if(W?.alarm>.02)meter(cx-70,underSign(),140,8,W.alarm,EMBER);
  },
  'epc-signal'(){
    veil(.45);const n=PB.srcs?[...PB.srcs].filter(s=>/^tower_knock/.test(s.n)).length:0,hot=Math.max(...[0,1,2].map(i=>recent('tower_knock'+i,.32)));if(W?.box!==sig.box){sig.box=W?.box;sig.count=0;}if(hot>.8&&!sig.hot){sig.count++;sig.hot=1;}if(hot<.5)sig.hot=0;
    panel(()=>{words('MATCH THE CALL',0,-104,17,GOLD);at(0,112,.62,()=>GLYPH.radio(W?.box===-1?CREAM:lit(.7)));if(W?.box===-1)glow(0,96,80,'255,220,170',hot);
      for(let i=0;i<3;i++){const x=(i-1)*88,a=W?.box===i;if(a)glow(x,-20,110,light,.3+hot*.6);box(x-32,-66,64,78,7,'#17131c',a||on('LMR'[i])?CREAM:lit(.7),4);line(lit(.7),4,x,-66,x,-86);for(let k=0;k<3;k++)disc(x+(k-1)*16,-28,6,a&&k<sig.count?GOLD:'#3a2a34');words(['LEFT','MIDDLE','RIGHT'][i],x,28,13,CREAM);}
      if(W?.box===-1)dots(3,sig.count,50);});
  },
  'epc-span'(){
    aim(6.5,3.4,.4,.4);
    if(W?.charlieLoad!==undefined){veil(.35);panel(()=>{const k=W.weight||0;at(0,40-k*50,1,()=>{box(-96,-16,192,24,5,'#2a2220',GOLD,4);for(let i=0;i<7;i++)disc(-84+i*28,-4,3,GOLD);},(W.lean||0)*.2);at(-60,104,.52,()=>body('pro',{}));at(60,104,.52,()=>body('cha',{talk:speaking('cha')}));meter(-80,112,160,9,k,GOLD);});return;}
    plan=null;const L=W?.lean||0,y=me.z;
    for(let i=0;i<34;i++){const z=Math.floor(y)-i+3,a=world(-.75,z,-EYE),b=world(.75,z,-EYE);if(a&&b)line(lit(clamp(lightAt(0,z)+.16-i*.004,0,.9)),Math.max(1.5,a[2]*.03),a[0],a[1],b[0],b[1]);}
    for(const s of [-1,1]){const p=[];for(let i=0;i<34;i+=2){const a=world(s*.75,Math.floor(y)-i+3,-EYE+1);if(a){p.push(a[0],a[1]);if(i%4===0){const b=world(s*.75,Math.floor(y)-i+3,-EYE);if(b)line(lit(.45),2,a[0],a[1],b[0],b[1]);}}}if(p.length>3)line(lit(.7),3,...p);}
    const s=W?.windSide||0;if(s&&(W.windOn||W.gustStartsIn!=null)){const k=W.windOn?1:.35;for(let i=0;i<(W.windOn?16:6);i++){const q=(t*(W.windOn?2.2:1)+i/16)%1,x=cx+s*w*(.5-q),v=h*(.2+((i*41)%46)/100);line(`rgba(214,226,255,${(Math.sin(q*Math.PI)*.7*k).toFixed(2)})`,3,x,v,x-s*w*.09,v+5);}}
    sign(W?.bracing?'BRACED':W?.windOn?(s<0?'WIND FROM THE LEFT: LEAN LEFT':'WIND FROM THE RIGHT: LEAN RIGHT'):W?.gustStartsIn!=null&&W.gustStartsIn<1.2?'GUST COMING':'WALK',!(W?.windOn&&!W?.bracing));
  },
  'epc-catch'(){options(['L','M','R'],['L','M','R'].map(label),[icon('key',.8),icon('key',.8),icon('key',.8)]);},
  'epc-rail'(){aim(6,3,.36);lane(2.6);if(W?.canTap)sign('TAP THE RAIL FOR CHARLIE',true);else if(W?.waitingForRelease)sign('LET GO FIRST',false);},
  'epc-passage'(){aim(6,2.8,.33);lane(2.3);if(!folk.has('cha'))guards.push([.9,1.4,'cha',{walk:W?.following?t*6:0}]);},
  'epc-cross'(){
    aim(7,3.7,.38);lane(6);const go=W?.open,y=live('yard_lift');if(y){const [r,f]=whereIs(y),p=eye(r,f,2.4);if(p){line(lit(.7),4,p[0],0,p[0],p[1]);box(p[0]-p[2]*.7,p[1],p[2]*1.4,p[2]*.8,4,'#1f1712',go?GOLD:EMBER,4);}}
    sign(go?'CROSS NOW':'LOAD OVERHEAD: WAIT',!!go);if(go&&W.remaining>0)meter(cx-80,underSign(),160,8,W.remaining/6,GOLD);
  },
  'epD-record'(){evidence();}
};
const gd={x:0,z:0,t:-9},sig={box:null,count:0,hot:0};
const progress=v=>{if(v>0)meter(cx-90,underSign(),180,8,v,GOLD);};
const seal=()=>{const n=['clerk_bell0','clerk_bell1'].map(v=>recent(v,.5));if(Math.max(...n)>0)for(const [i,v] of n.entries())if(v)glow(cx,h*.2,h*.16*(1+i*.5),'255,191,107',v);};
function echo(){
  veil(.45);const b=live('ep_bell_air');panel(()=>{for(const s of [-1,1]){const x=s*82,hot=b&&b.fix&&Math.sign(b.x)===s;box(x-42,-78,84,140,40,'#140f1c',hot?CREAM:lit(.6),4);for(let i=0;i<4;i++)line(lit(.35),3,x-30+i*20,-64,x-30+i*20,58);at(x,18,.72,()=>GLYPH.bell(hot?CREAM:lit(.6),hot?1:.05));if(hot)for(let i=0;i<4;i++){const k=(t*.9+i/4)%1;hoop(x,-14,26+k*78,lit((1-k)*.8),3);}words(s<0?'LEFT SCREEN':'RIGHT SCREEN',x,82,14,CREAM);}});
}
const EVENT={ward_gate:['door','gate'],doorc:['door','door'],ep_alarm_distant:['bell','alarm'],ep_archive_paper:['paper','paper'],ep_water_rise:['water','water'],ep_clockwork:['clock','clockwork'],ep_valve_clunk:['valve','valve'],ep_cross_signal:['bell','signal'],boot:['boots','footsteps']};
function evidence(){
  veil(.5);const p=(W?.record?.played||[]).filter((n,i,a)=>!(/^boot/.test(n)&&/^boot/.test(a[i-1]||''))),q=EVENT[W?.record?.reference]||(/^boot/.test(W?.record?.reference)?EVENT.boot:null);
  panel(()=>{words(q?'ONE SOUND ON ITS OWN':'WHAT HAPPENED FIRST?',0,-94,18,GOLD);line(lit(.5),4,-130,46,130,46);
    const list=q?[W.record.reference]:p,n=Math.max(3,list.length);list.forEach((v,i)=>{const e=EVENT[v]||EVENT.boot,x=(i-(n-1)/2)*(236/n),hot=live(v);if(hot)glow(x,8,80,light,.7);disc(x,46,6,hot?CREAM:GOLD);at(x,34,.62,()=>GLYPH[e[0]](hot?CREAM:lit(.8),hot?1:.1));words(e[1],x,66,14,CREAM);if(!q)words(i+1,x,86,15,GOLD);});});
}
function trains(single){
  aim(5.5,3.2,.36,.42);plan=null;const c=W?.clocks||[],mid=W?.lane??1;turns.lane=(turns.lane??mid)+(mid-(turns.lane??mid))*.15;const shift=(turns.lane-1)*2.6;
  for(let i=0;i<3;i++){
    if(single&&i!==1)continue;const x=(i-1)*2.6-shift,ok=W?.safe?.[i];
    for(let z=-2;z<30;z+=1.2){const a=eye(x-.8,z,-EYE),b=eye(x+.8,z,-EYE);if(a&&b)line(lit(.34-z*.009),Math.max(1.5,a[2]*.05),a[0],a[1],b[0],b[1]);}
    for(const s of [-.55,.55]){const a=eye(x+s,-3,-EYE+.05),b=eye(x+s,32,-EYE+.05);if(a&&b)line(lit(.75),3,a[0],a[1],b[0],b[1]);}
    const q=eye(x+1.1,7,.7);if(q){glow(q[0],q[1],q[2]*.8,ok?'150,240,170':'255,70,50',.8);disc(q[0],q[1],q[2]*.13,ok?'#a6f3b4':'#ff4a32');}
    const k=c[i];if(k>1.6&&k<9.65){const front=k<4?(4-k)*6.667:0,p=eye(x,Math.max(front,.8),-EYE),tail=eye(x,front+(k>9?(9.65-k)*16:18),-EYE);if(p){const u=p[2]*.0205;if(tail){const v=tail[2]*.0205;poly('#0d1220',p[0]-48*u,p[1]-88*u,tail[0]-48*v,tail[1]-88*v,tail[0]-48*v,tail[1],p[0]-48*u,p[1]);poly('#0d1220',p[0]+48*u,p[1]-88*u,tail[0]+48*v,tail[1]-88*v,tail[0]+48*v,tail[1],p[0]+48*u,p[1]);}glow(p[0],p[1]-30*u,130*u,'255,223,154',.5);at(p[0],p[1],u,()=>GLYPH.train(lit(1)));}}
  }
  sign(W?.safe?.[mid]?'CLEAR: CROSS':'TRAIN: WAIT',!!W?.safe?.[mid]);progress((W?.progress||0)/(W?.distance||1));
}
function fight(A){
  aim(4,6.2,.9,h>w?.46:h<480?.58:.5,h<480?1.1:1.4);plan=null;tall=1.2;
  if(planKey!=='ring'){planKey='ring';ringPlan=survey([[-5.6,5.6,-4.7,4.7]]);}plan=ringPlan;planOf=null;
  if(!A)return;const [r,f]=turnTo(A.x,A.z),who=W?.phase==='lesson'?'lar':S.scene>=11?'guard':'mask',k=A.kind,st=A.state;
  const p=eye(r,f,-EYE);if(!p)return;const s=p[2]*1.76/180,open=st==='recover'||st==='won';
  if(st==='windup'){const u=1-clamp((A.remaining||0)/1.6,0,1);
    if(k==='swing')for(let i=0;i<3;i++)hoop(p[0],p[1]-96*s,(70+i*14)*s,`rgba(255,243,223,${.25+u*.6})`,5*s+1,-2.5+u*2+i*.1,-1.3+u*2.6);
    if(k==='charge'){glow(p[0],p[1]-100*s,230*s,'150,190,255',.4+.4*Math.random());for(let i=0;i<5;i++){let a=i/5*TAU+t,x=p[0],y=p[1]-100*s;const q=[x,y];for(let j=0;j<5;j++){x+=Math.cos(a+(Math.random()-.5)*2)*22*s;y+=Math.sin(a+(Math.random()-.5)*2)*22*s;q.push(x,y);}line('#cfe0ff',2.5,...q);}}
    if(k==='grab'){const m=eye(0,0,-.4);if(m)for(let j=0;j<=9;j++){const v=j/9*u,x=p[0]+(m[0]-p[0])*v,y=p[1]-90*s+(m[1]-p[1]+90*s)*v+Math.sin(j+t*9)*7;hoop(x,y,7*s+2,'#ffbf6b',4);}}
  }
  if(open)glow(p[0],p[1]-90*s,170*s,'255,191,107',.8);
  guards.push([r,f,who,{danger:!open&&who!=='lar',talk:speaking(who),name:1,walk:st==='approach'||st==='footwork'?t*7:0,arms:c=>{const u=st==='windup'?-.9:.2;at(30,-108,1,()=>{line(COAT,12,0,0,20,26);line(c,3,0,0,20,26);line(k==='charge'&&st==='windup'?'#cfe0ff':'#c9b2a0',7,20,26,34,-26);},u);if(open)for(let i=0;i<3;i++)ink(GOLD,4,`M${-16+i*4} ${-104+i*20}l${30-i*3} ${5+Math.sin(t*30+i)*3}`);}}]);
  const say={windup:{swing:['SWING: GUARD',false],charge:['ELECTRIC: GET AWAY',false],grab:['CHAINS: SIDESTEP',false]}[k],recover:['ARMOUR OPEN: STRIKE',true]}[st];if(say)sign(...say);
  if(A.maxFoe){const wide=Math.min(w*.34,h*.42),y=h*(h>w?.6:.64);words('YOU',cx-wide*.75,y-14,16,CREAM);meter(cx-wide*1.25,y,wide,10,A.hp/A.maxHP,GOLD);meter(cx-wide*1.25,y+15,wide*.7,5,A.energy,'#9fd0ff');if(A.maxFoe<50){words((FOLK[who].name||'').toUpperCase(),cx+wide*.75,y-14,16,CREAM);meter(cx+wide*.25,y,wide,10,A.foe/A.maxFoe,EMBER);}}
}
let ringPlan=null;

// ------------------------------------------------------------------ for somebody who has just arrived
const NOTE={
  walk:'Walking by ear. Each sound lights up what is around it. The gold light is where the story goes next.',choice:'A choice. Nothing on screen says which is right.',listen:'A quiet moment. The player can lean in and listen.',
  pong:'Slater’s pinball table. Hear which side the ball is coming down, and hit it back when it pings.',nave:'Only move while the bell is ringing. It hides your footsteps from the wardens.',
  'crypt-sluice':'Pull left, then right, to open the drain.',bells:'The lock plays a tune. Play it back.',dial:'Turn the dial until the ticking is straight ahead, then press.','vault-ring':'Turn the ring until the ticking is straight ahead, then press.',
  spar:'Footwork only. Follow the sound of the steps.',arena:'Rushing air: guard. Electricity or chains: get out of the way. Rattling armour: strike.',
  'epA-docket':'A freight docket, left behind.','epA-valve':'Hold a valve to close it. The higher the hiss, the more pressure is left.','epA-rail':'A clear track clicks low. A train rings high. Change track or wait, then cross.','epA-footway':'One track to cross. Wait for the low click.',
  'epA-tune':'Turn the dial to the wardens’ channel, then listen until the static clears.','epA-bells':'Play back the call the wardens use.','epA-arch':'A guard walks in a loop. Move while his boots are far away.',
  'epb-classify':'Each file has a seal made of two bells. Which drawer does it belong in?','epb-compare':'Three people. Whose record is this?','epb-pressure':'Low knocking means too little pressure. Whistling means too much.','epb-balance':'Share the water between the street and the works below.',
  'epb-latch':'Pull the chain until it catches, let it back, and pull again.','epb-knock':'Knock on the door. The pause between knocks is remembered.','epb-echo':'One screen is open and rings out. The other is blocked and sounds flat.','epb-bearing':'Turn to face the voice behind the screen.',
  'epc-hunt':'A guard is hunting by ear. Crouch, use the steam, or throw a bolt to send him the wrong way.','epc-signal':'Count the knocks in the call, then find the box that answers with the same number.','epc-span':'A narrow bridge in high wind. Lean into each gust.','epc-catch':'Which catch did the tap come from?',
  'epc-rail':'Follow the rail by touch and sound.','epc-passage':'Walking out together. Stop, and he waits.','epc-cross':'Loads swing overhead. Cross in the gaps.','epD-record':'A recording of the past. What happened first?'
};
const FEET={creep:'Tap left foot, right foot. Slowly: he can hear, and he can’t see.',chase:'Left, right, left, right to run. Follow the air at each turning.','escape-care':'Small, slow steps. Give him room.',lesson:'Left foot, then right foot. That is how you walk down here.'};
let card=null,wasScene=-9;
function title(dt){
  if(S.scene!==wasScene){wasScene=S.scene;card=S.scene>=0?{t:0,name:PB.scenes[S.scene]?.name||''}:null;things.clear();folk.clear();rings.length=0;trail=[];plan=null;planOf=null;planKey='';}
  [air,light]=PLACES[PB.scenes[S.scene]?.name]||PLACES['In the dark'];
  if(!card)return;card.t+=/^(none|skip)$/.test(S.mode)?dt:dt*3;
}
ST.resize=()=>{w=ST.w;h=ST.h;cx=w/2;sky='';};
ST.playing=()=>S.scene>=0&&!$('game').classList.contains('paused');
ST.changed=()=>{if(!S.caps)$('cap').replaceChildren();};
ST.draw=dt=>{
  t=ST.t;frameTime=dt;W=S.world;guards=[];now=PB.now();
  const m=S.mode;title(dt);look(dt);listen(dt);tall=2.2;
  if(PB.map?.rects){if(planOf!==PB.map){planOf=PB.map;planKey='map';plan=survey(PB.map.rects);}}
  else if(planOf||planKey==='map'||planKey==='ring'&&!/arena|spar/.test(m)){planOf=null;planKey='';plan=null;}
  backdrop();
  let over=false;const run=MECHANIC[m],flat=QUIET.test(m)||m==='choice';
  if(!run)aim(PB.map?7.2:5.6,PB.map?4.4:3,PB.map?.46:.36,.43);
  if(!PB.map&&!run){const z=Math.round(me.z),x=Math.round(me.x),k='open'+x+','+z;if(planKey!==k){planKey=k;plan={walls:[],floor:[]};for(let a=-11;a<=11;a++)for(let b=-11;b<=11;b++)if(a*a+b*b<122)plan.floor.push(x+a,z+b);}}
  // A mechanic with a place in the room is drawn with the room. One held in the hands goes on top.
  later=run&&!flat?[]:null;if(run&&!flat)run();const waiting=later||[];later=null;
  room();drawRings();trailMarks();wayfinding();
  if(!flat&&W?.charlieLoad===undefined)cast();
  for(const show of waiting)show();
  if(run&&flat)run();
  else if(m==='none'&&/^(call|listen|step|accepted)$/.test(W?.phase)&&W.pattern?.length)over=true,notes(null,W.heard||0,W.pattern.length,'LISTEN');
  else if((m==='none'||m==='skip')&&W?.phase==='listen'&&W.round&&W.latches!==undefined)over=true,MECHANIC.bells();
  else if(m==='none'&&/^(play-record|reference)$/.test(W?.phase))over=true,evidence();
  else if(m==='none'&&W?.task==='echo'&&live('ep_bell_air')?.fix)over=true,echo();
  badge();
  if(card&&card.t<4.2&&card.name){const a=clamp(card.t*2,0,1)*clamp((4.2-card.t)*1.4,0,1),px=Math.min(h*.13,w/(card.name.length*.46));faded(a,()=>{veil(.5);glow(cx,h*.42,h*.5,light,.35);words(card.name.toUpperCase(),cx,h*.42,px,CREAM);line(lit(.9),3,cx-px*1.3,h*.42+px*.72,cx+px*1.3,h*.42+px*.72);});}
  else if(S.area&&!flat&&!over)words(S.area,cx,w<=760?120:64,clamp(h*.026,15,20),lit(.95));
  ST.note(W?.charlieLoad!==undefined&&m==='epc-span'?'Lifting a beam between two people. Hold it level.':m==='feet'?FEET[W?.phase]||FEET.lesson:NOTE[m]||'');
};
addEventListener('keydown',e=>{const k={ArrowLeft:'L',ArrowRight:'R',ArrowUp:'M'}[e.key];if(k)pressed[k]=PB.now();},{passive:true});
ST.start();
}
