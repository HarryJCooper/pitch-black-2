/* A map of plain overlapping rectangles (cover) has walls too: the first echoes, the gaps in them and the bass by them must be those of the same rooms told as boxes.   node tests/rims.cjs [WORLD_JS] */
const fs=require('fs'),path=require('path'),assert=require('assert');global.document={currentScript:{src:'file:///x/a.js'}};global.location={href:'file:///x/'};
const Plain=new Function(fs.readFileSync(process.argv[2]||path.join(__dirname,'../pb3d/world.js'),'utf8')+';return PBSpace.Space')();
const Space=class extends Plain{constructor(w,p){if(w.cover)w={...w,rooms:Object.fromEntries(Object.entries(w.rooms).map(([k,r])=>[k,{...r,test:(x,z)=>x>=r.x[0]&&x<=r.x[1]&&z>=r.z[0]&&z<=r.z[1]}]))};super(w,p)}};
let seed=7;const rnd=(a,b)=>a+(b-a)*(seed=seed*16807%2147483647)/2147483647,near=(a,b,t=1e-6)=>Math.abs(a-b)<t;
/* one hall as a box, as one rectangle, and as two that overlap: all the same */
{const room={x:[-4,4],z:[-9,9],high:5,wall:'brick'},props=[{x:[1,3],z:[-2,-1.6],high:2.5,mat:'wood'}],box=new Space({rooms:{a:room},props},0),one=new Space({rooms:{a:room},cover:[[-4,4,-9,9]],props},0),two=new Space({rooms:{a:room},cover:[[-4,4,-9,2],[-4,4,-1,9]],props},0);
  for(let i=0;i<400;i++){const e={x:rnd(-3.9,3.9),z:rnd(-8.9,8.9)},q={x:rnd(-3.9,3.9),z:rnd(-8.9,8.9)};if(Math.abs(e.z+1.8)<.4||Math.abs(q.z+1.8)<.4)continue;const B=box.sides(e),want=box.bounce(B,e,q);
    for(const s of [one,two]){const S=s.sides(e);S.forEach((o,j)=>assert(near(o.at,B[j].at)&&near(o.d,B[j].d)&&near(o.lo,B[j].lo)&&near(o.hi,B[j].hi)&&o.mat===B[j].mat,'side '+j));const k=s.bounce(S,e,q);
      /* right in a corner a rectangle's wall ends a few tens of centimetres softly */k.forEach((v,j)=>{const o=S[j],w=o.ax==='x'?'z':'x',a=Math.abs(o.at-e[o.ax]),b=Math.abs(o.at-q[o.ax]),c=e[w]+(q[w]-e[w])*a/(a+b);if(!o.prop&&Math.min(c-o.lo,o.hi-c)>.36)assert(near(v,want[j]),'share '+[j,v,want[j]])})}}}
/* an L: a hall 6 wide going on into an arm on the right between z 0 and 4 */
{const s=new Space({rooms:{a:{x:[-3,3],z:[-10,10],wall:'stone',high:5},b:{x:[3,12],z:[0,4],wall:'brick',high:5}},doors:[{a:'a',b:'b',across:'z',x:3,z:2,w:4}],cover:[[-3,3,-10,10],[2,12,0,4]]},0);
  let S=s.sides({x:0,z:-5});assert(near(S[1].at,3)&&near(S[1].lo,-10)&&near(S[1].hi,0)&&S[1].mat==='stone');S=s.sides({x:0,z:2});assert(near(S[1].at,12)&&near(S[1].lo,0)&&near(S[1].hi,4)&&S[1].mat==='brick');
  /* the place it would bounce is where the arm opens: nothing comes back from there */
  S=s.sides({x:0,z:-1});const gone=s.bounce(S,{x:0,z:-1},{x:0,z:4});assert(gone[1]===0,'no wall there: '+gone);const there=s.bounce(S,{x:0,z:-1},{x:0,z:-6});assert(near(there[1],1)&&near(there[0],1))}
/* a door shut across the floor sends sound back, and open it doesn't */
{const s=new Space({rooms:{a:{x:[-2,2],z:[-8,0],wall:'stone'},b:{x:[-2,2],z:[0,8],wall:'stone'}},doors:[{id:'d',a:'a',b:'b',across:'x',x:0,z:0,w:4,kind:'door',open:0}],cover:[[-2,2,-8,8]]},0),e={x:.3,z:-3},q={x:-.4,z:-5};let S=s.sides(e);assert(near(S[3].at,0)&&S[3].mat==='wood'&&s.bounce(S,e,q)[3]>.99);s.door('d',1);S=s.sides(e);assert(near(S[3].at,8)&&S[3].mat==='stone')}
/* outdoors, and off the map, there are none */
assert(new Space({rooms:{a:{x:[-9,9],z:[-9,9],open:true}},cover:[[-9,9,-9,9]]},0).sides({x:0,z:0})===null);
console.log('ok');
