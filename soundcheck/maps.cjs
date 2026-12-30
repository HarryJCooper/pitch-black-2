/* Every map of a game, as given to the engine, for sight.cjs.   node soundcheck/maps.cjs hush|pong|ep2 REPO > MAPS.json */
const fs=require('fs'),path=require('path'),vm=require('vm'),[,,game,R]=process.argv,rd=f=>fs.readFileSync(path.join(R,f),'utf8'),ctx=vm.createContext({console,setTimeout,Math,Promise,performance});ctx.globalThis=ctx;
const engine=f=>vm.runInContext(rd(f).split('const PBWorld=')[0],ctx),clean=o=>JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='function'?undefined:v));
(async()=>{const out={};
if(game==='hush'){engine('pb3d/world.js');for(const f of ['world.js','game.js','levels.js'])vm.runInContext(rd('stealth/site/'+f).replace(/^const (W|Hush)=/m,'var $1=globalThis.$1='),ctx,{filename:f});
  const none={gain:{setTargetAtTime(){}}},mixer={clips:{},ctx:{currentTime:0},fader:none,srcs:new Set(),play:()=>({stop(){},dur:1}),enter(){},frame(){}},H=ctx.Hush||vm.runInContext('Hush',ctx);
  for(let i=0;i<H.levels.length;i++){const g=new H.Game({mixer,lines:{},store:{stones:2,boots:.6}});g.load(i).catch(()=>{});await null;out[H.levels[i].title]=clean(g.w.scene())}}
else if(game==='pong'){engine('site/pb3d/world.js');const a=rd('site/arena.js');vm.runInContext('globalThis.PB=globalThis.PB||{};globalThis.window=globalThis',ctx);vm.runInContext(rd('site/spaces.js'),ctx);
  const i=a.indexOf('const MADE'),j=a.indexOf('\n}',a.indexOf('function rooms('))+2,apart=a.match(/const [^;]*APART[^;]*;/)[0];
  const all=vm.runInContext('(()=>{'+apart+a.slice(i,j)+';return rooms()})()',ctx);for(const k in all)out[k]=clean({rooms:{[k]:all[k]}})}
else{ // episode 2: every stretch of plain rectangles in the source, and the named places that need nothing from play
  engine('pb3d/world.js');const w=rd('pb3d/world-ep2.js'),lit=(t,i)=>{let d=0,q=null;for(let k=i;k<t.length;k++){const c=t[k];if(q){if(c==='\\')k++;else if(c===q)q=null}else if('\'"`'.includes(c))q=c;else if('[{('.includes(c))d++;else if(']})'.includes(c)&&--d===0)return t.slice(i,k+1)}};
  const a=w.indexOf('const rings='),b=w.indexOf('\n  };',w.indexOf('const PLACES='))+5,P=vm.runInContext('(()=>{const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),STRIDE=1;'+w.slice(a,b)+';return PLACES})()',ctx),miss=[];
  const keep=(n,spec)=>{const t={};for(const [k,r] of Object.entries(spec.rooms))if(r.test){t[k]=r.test.toString();
    if(/\bcell\(/.test(t[k])){ // worked out from a grid only the game has: written down as a grid of its own, a step of .1 m
      const R=Object.values(spec.rooms),c=spec.cover||[],x0=Math.min(...R.map(q=>q.x[0]),...c.map(q=>q[0]))-1,x1=Math.max(...R.map(q=>q.x[1]),...c.map(q=>q[1]))+1,z0=Math.min(...R.map(q=>q.z[0]),...c.map(q=>q[2]))-1,z1=Math.max(...R.map(q=>q.z[1]),...c.map(q=>q[3]))+1,nx=Math.round((x1-x0)*10),nz=Math.round((z1-z0)*10),runs=[];let was=false;
      for(let i=0;i<nx*nz;i++){const v=!!r.test(x0+((i/nz|0)+.5)/10,z0+(i%nz+.5)/10);if(v!==was){runs.push(i);was=v}}
      t[k]=`(()=>{const R=${JSON.stringify(runs)};return(x,z)=>{const i=Math.floor((x-(${x0}))*10),j=Math.floor((z-(${z0}))*10);if(i<0||j<0||i>=${nx}||j>=${nz})return false;const n=i*${nz}+j;let a=0,b=R.length;while(a<b){const m=a+b>>1;R[m]<=n?a=m+1:b=m}return a%2===1}})()`}}out[n]={...clean(spec),test:t}};
  // names that a few maps use, with the values they have in play
  vm.runInContext('var cz=-14,HALL=[2.9,.56,2300,.055],BOILER=[1.15,.5,5200,.012],OFFICE=[.34,.13,3400,.014],TUNNEL=[.24,.07,1500,.008],LOBBY=[.8,.4,2600,.022],YARD=[.36,.05,8000,.006],R=12.5,world={sluiceOpened:false},S={freed:false},nobody={name:"Causeway",test:()=>true,surface:"wood",stepWet:.02,room:[.22,.022,9500,.005]}',ctx);
  {const m=rd('game.js').match(/const entryRects=(\[\[.*?\]\]),/);if(m)vm.runInContext('var entryRects='+m[1],ctx)}
  for(const f of fs.readdirSync(R).filter(f=>/^(game|epic-part-.)\.js$/.test(f)&&!/^$/.test(f))){const t=rd(f);for(const m of t.matchAll(/(rects|Rects)\s*[:=]\s*\[\s*\[/g)){const line=t.slice(0,m.index).split('\n').length,n=f.replace(/\.js|epic-part-/g,'')+' line '+line;
    try{const rects=vm.runInContext(lit(t,m.index+m[0].indexOf('[')),ctx),z=t.slice(m.index).match(/[zZ]ones\s*[:=]\s*\[/);if(!z||z.index>4000)throw Error('no zones near');const zones=vm.runInContext('('+lit(t,m.index+z.index+z[0].length-1)+')',ctx);keep(n,P['ground-map']({rects,zones}).world)}catch(e){miss.push(n+': '+e.message)}}
    for(const [k,name] of [['entryRects','nave-porch'],['opened','nave-porch']]){const m=t.match(new RegExp('const '+k+'=\\['));if(m)try{keep(name+' '+k,P[name]({rects:vm.runInContext(lit(t,m.index+m[0].length-1),ctx)}).world)}catch(e){miss.push(name+' '+k+': '+e.message)}}}
  for(const k of Object.keys(P))if(!/^ground/.test(k)&&!out[k])try{keep(k,P[k]({moved:()=>0}).world)}catch(e){miss.push(k+': '+e.message)}
  // PLAYED=log-maps.jsonl, which record-main.sh writes with MAPS=1: the places a recording really went through
  if(process.env.PLAYED)for(const [i,l] of fs.readFileSync(process.env.PLAYED,'utf8').trim().split('\n').entries()){try{const m=JSON.parse(l);keep('play '+m.scene+' '+i,P['ground-map']({rects:m.rects,zones:m.zones.map(z=>({...z,test:vm.runInContext('('+z.test+')',ctx)}))}).world)}catch(e){miss.push('play '+i+': '+e.message)}}
  if(miss.length)console.error('left out:\n  '+miss.join('\n  '))}
console.log(JSON.stringify(out))})();
