// Every guarded crossing of episode 2 with the game's own guard, silent and very fast: how often three kinds of player are heard and caught.
// node soundcheck/crossings.cjs GAME ENGINE_WORLD_JS [runs, 40]
const fs=require('fs'),vm=require('vm'),[,,R,V,N=40]=process.argv,rd=f=>fs.readFileSync(R+'/'+f,'utf8');
const lit=(t,i)=>{let d=0,q=null;for(let k=i;k<t.length;k++){const c=t[k];if(q){if(c==='\\')k++;else if(c===q)q=null}else if('\'"`'.includes(c))q=c;else if('[{('.includes(c))d++;else if(']})'.includes(c)&&--d===0)return t.slice(i,k+1)}};
const G=rd('game.js'),grab=n=>{const i=G.indexOf('function '+n+'('),p=lit(G,G.indexOf('(',i)),j=G.indexOf('{',G.indexOf('(',i)+p.length);return G.slice(i,j)+lit(G,j)};
let clock=0,seed=1;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};const M=Object.create(Math);for(const k of Object.getOwnPropertyNames(Math))M[k]=Math[k];M.random=rand;
const ctx=vm.createContext({console,Math:M,performance,setTimeout});
vm.runInContext(fs.readFileSync(V,'utf8').split('const PBWorld=')[0],ctx);
const w=rd('pb3d/world-ep2.js'),a=w.indexOf('const rings='),b=w.indexOf('\n  };',w.indexOf('const PLACES='))+5;
vm.runInContext('var PLACES=(()=>{const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),STRIDE=1;'+w.slice(a,b)+';return PLACES})()',ctx);
Object.assign(ctx,{T:{t:0,ticks:new Set(),waits:[]}});
vm.runInContext(`var world={sluiceOpened:false},me={x:0,z:0,h:0},S={},L={nr_cover_stone:1},BOOTS=['b'],now=()=>T.t,rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],soft=()=>1,
 snd=()=>({dead:false,stop(){this.dead=true},dur:1}),fx=snd,play=snd,bark=snd,me_=snd,speech=[],activeSpeech=()=>[],releaseLatch=()=>{T.stopped=1},coached=()=>true,coach=()=>{},clearInput=()=>{},say=async()=>{},mode=m=>{S.mode=m},
 put=(x,z,h=0)=>{me.x=x;me.z=z;me.h=h},tick=f=>{T.ticks.add(f);return()=>T.ticks.delete(f)},wait=s=>new Promise(r=>T.waits.push([T.t+s,r])),manner=()=>({tick(){},hush(){},stop(){},sounding:false}),
 turnTo=(o,h,dt)=>{o.facing=h},PB={tone(){},acoustics:null};var cz=-14,R=12.5,nobody={name:'c',test:()=>true,surface:'wood',stepWet:.02,room:[.22,.022,9500,.005]};
`+grab('acousticMap')+'\n'+grab('quietGround'),ctx);
const X=[];for(const f of ['game.js',...'abcde'].map(x=>x.length>1?x:`epic-part-${x}.js`)){const t=rd(f);for(const m of t.matchAll(/await (?:api\.)?quietCrossing\(\{/g)){try{const o=vm.runInContext('('+lit(t,m.index+m[0].length-1)+')',ctx);X.push([f.replace(/epic-part-|\.js/g,'')+' '+t.slice(0,m.index).split('\n').length,o])}catch(e){console.log('left out',f,e.message)}}}
const BOTS={reckless:{obey:0,cover:0},careless:{obey:.7,cover:.3},careful:{obey:1,cover:.97}};
(async()=>{const tot={};for(const [name,o] of X){const row=[];const map=ctx.acousticMap(o.rects,o.zones);let space=null;if(!o.gallery&&o.world!==false){const s=new (vm.runInContext('PBSpace.Space',ctx))(ctx.PLACES['ground-map']({rects:o.rects,zones:o.zones,rain:o.rain||0}).world,1);const cl=v=>Math.max(0,Math.min(1,v));
   space={path(q,p){const r=s.route(s.from(p),q);return r?{d:r.len,occ:cl(r.loss[1]/30)}:{d:Infinity,occ:1}}}}
  for(const [bn,B] of Object.entries(BOTS)){let heard=0,falls=0,time=0,stuck=0;for(let run=0;run<+N;run++){seed=run*7919+13;const T=ctx.T;T.t=0;T.ticks.clear();T.waits.length=0;ctx.S.world={};ctx.S.falls=0;ctx.S.mode='walk';ctx.S.aid=null;
    ctx.PB.acoustics=space?{world:space,rainAt:()=>o.rain||0}:null;ctx.put(o.start.x,o.start.z,0);
    const {rects,zones,start,goal,sound,every,soundGain,posts,cover,inside,back=start,hint,aid,radius=2.1,speed=2.9,hearing=11,gallery=null,world,rain,...who}=o;
    const q=ctx.quietGround(map,{posts,cover,inside,back,hearing,gallery,...who});let hold=2+rand()*12,trav=0,next=.055,h0=0,decided=null,wasCov=false,go=true;
    const me=ctx.me,dt=1/30;while(T.t<240){T.t+=dt;for(const f of [...T.ticks])f(dt,T.t);for(let i=T.waits.length;i--;)if(T.waits[i][0]<=T.t)T.waits.splice(i,1)[0][1]();if(T.waits.length||T.busy){}await null;
     if(ctx.S.mode!=='walk'){hold=0;await null;await null;continue}
     const Q=q.state;if(Q.heard>h0){h0=Q.heard;hold=rand()<B.obey?T.t+6:0}
     if(Q.covered!==wasCov){wasCov=Q.covered;go=Q.covered||rand()>B.cover}
     if(T.t<hold||(cover&&Q.inside&&!go))continue;
     if(!cover&&bn==='careful'&&Q.inside&&Math.hypot(me.x-Q.guard.x,me.z-Q.guard.z)<hearing*.9&&rand()<.6)continue;
     const p=map.route(goal),d=Math.hypot(p.x-me.x,p.z-me.z);if(Math.hypot(goal.x-me.x,goal.z-me.z)<radius)break;const v=Math.min(d,speed*dt);me.h=Math.atan2(p.x-me.x,me.z-p.z);const nx=me.x+(p.x-me.x)/d*v,nz=me.z+(p.z-me.z)/d*v;if(map.inside(nx,nz)){me.x=nx;me.z=nz}
     trav+=v;if(trav>next){trav=0;next=1.02;q.step()}}
    heard+=q.state.heard;falls+=q.state.falls;time+=T.t;if(T.t>=240)stuck++;q.stop()}
   row.push(`${bn} ${(heard/N).toFixed(1)}/${(falls/N).toFixed(1)}/${(time/N).toFixed(0)}s${stuck?' stuck '+stuck:''}`);const t=tot[bn]||=[0,0,0];t[0]+=heard/N;t[1]+=falls/N;t[2]+=stuck}
  console.log(name.padEnd(10),row.join('  |  '))}
 console.log(V,'ALL',Object.entries(tot).map(([k,v])=>k+' heard '+v[0].toFixed(1)+' caught '+v[1].toFixed(1)+' stuck '+v[2]).join(' | '))})();
