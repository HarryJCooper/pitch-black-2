/* Ear and sound exactly in line with the edge of a wall somewhere, in plain sight of each other.   node tests/lineups.cjs [WORLD_JS]
   Maps are drawn in whole and half metres, so this happens all the time: half the crowd in a market stood in line with a wall and lost up to 100 dB (up to 2.20).
   Forty made-up maps of overlapping rectangles, some of them open to the sky, and everything on a half-metre grid. Nothing in plain sight may lose more than 8 dB beyond distance and air. */
const fs=require('fs'),path=require('path'),assert=require('assert');global.document={currentScript:{src:'file:///x/a.js'}};global.location={href:'file:///x/'};
const Space=new Function(fs.readFileSync(process.argv[2]||path.join(__dirname,'../pb3d/world.js'),'utf8')+';return PBSpace.Space')();
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,half=(a,b)=>Math.round((a+(b-a)*rnd())*2)/2;let N=0,bad=0,worst=0,at='';
for(let m=0;m<40;m++){const cover=[];let x=0,z=0;for(let i=0;i<7;i++){const w=half(3,14),d=half(3,14),r=[x-half(1,w-1),0,z-half(1,d-1),0];r[1]=r[0]+w;r[3]=r[2]+d;cover.push(r);x=half(r[0]+1,r[1]-1);z=half(r[2]+1,r[3]-1)}
  const all=[0,1,2,3].map(k=>Math[k&1?'max':'min'](...cover.map(r=>r[k]))),cut=half(all[2]+2,all[3]-2),sky=[undefined,'courtyard',true][m%3],doors=[];
  const rooms={south:{test:(x,z)=>z>=cut,x:[all[0],all[1]],z:[cut,all[3]],open:sky,wall:'brick',high:7},north:{test:()=>true,x:[all[0],all[1]],z:[all[2],cut],wall:'stone',high:4}};
  const runs=[];for(let q=all[0]+.25;q<all[1];q+=.5)if(cover.some(r=>q>r[0]&&q<r[1]&&cut-.25>r[2]&&cut-.25<r[3])&&cover.some(r=>q>r[0]&&q<r[1]&&cut+.25>r[2]&&cut+.25<r[3])){const l=runs.at(-1);if(l&&q-l[1]<.6)l[1]=q;else runs.push([q,q])}
  runs.forEach(([a,b],i)=>doors.push({id:'d'+i,a:'south',b:'north',x:(a+b)/2,z:cut,w:b-a+.5,across:'x',kind:'gap'}));
  const s=new Space({cover,rooms,doors},1),air=q=>cover.some(r=>q.x>r[0]&&q.x<r[1]&&q.z>r[2]&&q.z<r[3]);
  for(const way of ['x','z'])for(let n=0;n<700;n++){const a={x:half(all[0],all[1]),z:half(all[2],all[3])},b={...a};b[way]+=half(1,12);let ok=true;const len=Math.hypot(a.x-b.x,a.z-b.z);for(let k=0;k<=len*5&&ok;k++)for(const [i,j] of [[-.4,-.4],[-.4,.4],[.4,-.4],[.4,.4]])if(!air({x:a.x+(b.x-a.x)*k/(len*5)+i,z:a.z+(b.z-a.z)*k/(len*5)+j})){ok=false;break}
    if(!ok)continue;const r=s.route(s.from(a),b),L=r?r.loss[1]+20*Math.log10(Math.max(1,r.len)/Math.max(1,len)):99;N++;if(L>8)bad++;if(L>worst){worst=L;at=`map ${m}: ${a.x},${a.z} to ${b.x},${b.z}`}}}
console.log(`${N} pairs in plain sight, ${bad} too quiet, worst ${worst.toFixed(1)} dB (${at})`);assert(N>2000&&!bad);
/* and a real one, the market of episode 2: the listening post in the lane, where the sound clips several corners in a row, each only just */
{const m=require('./market.json');for(const r of Object.values(m.rooms))r.test=new Function('x','z','return '+r.where);const s=new Space(m,1),post={x:-22,z:-1};let deep=0;
  for(let x=-21.5;x<=-19.5;x+=.25)for(let z=-22;z<=-20;z+=.25){const r=s.route(s.from({x,z}),post);if(!r)continue;const l=r.loss.map(v=>v+20*Math.log10(r.len/Math.hypot(x-post.x,z-post.z)));if(x===-20.5&&z===-21)console.log('the listening post loses',l.map(v=>v.toFixed(1)).join(' '),'dB');if(s.see({x,z},post))deep=Math.max(deep,l[0])}
  console.log('and at most',deep.toFixed(1),'dB of its bass from anywhere near there in plain sight');assert(deep<10.5)}
console.log('ok');
