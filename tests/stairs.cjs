/* node tests/stairs.cjs [WORLD.JS]   walk the whole stair, up and down, with footsteps and with talk, and see that nothing jumps */
const fs=require('fs');global.document={currentScript:{src:'file:///x/a.js'}};global.location={href:'file:///x/'};
const Space=new Function(fs.readFileSync(process.argv[2]||require('path').join(__dirname,'../pb3d/world.js'),'utf8')+';return PBSpace.Space')();let bad=0;
for(const to of [1,-1])for(const above of ['wood','stone','carpet'])for(const impact of [true,false])for(const ear of [{x:-2,z:-2},{x:0,z:3},{x:7,z:0}]){
 const s=new Space({rooms:{hall:{x:[-4,4],z:[-5,5],high:3,wall:'plaster',floor:'wood',above,below:above},next:{x:[4,9],z:[-5,5],high:3,wall:'plaster',floor:'wood',above,below:above}},doors:[{id:'d',a:'hall',b:'next',x:4,z:0,w:1,kind:'gap'}],stairs:[{x:-3,z:-4,w:1.2,to,top:{x:-3,z:-1}}]},1),t=s.from(ear);
 let was=null,worst=[0],w3=[0,0,0],L=[];const N=400;
 for(let i=0;i<=N+100;i++){const u=i<=100?1:1-(i-100)/N,z=i<=100?2-3*i/100:-1-3*(1-u),q={x:-3,z,storey:to*u,impact},a=s.arrive(t,q),
  e=[0,1,2].map(k=>10*Math.log10([a.air,a.wall].reduce((g,x)=>x?g+10**(-x.loss[k]/10)/Math.max(.5,x.gain??x.len)**2:g,1e-7))),all=[...e,20*Math.log10(Math.max(1e-4,a.home===a.here?a.far:a.into))];
  if(was)all.forEach((v,k)=>{const d=Math.abs(v-was[k]);if(d>worst[0])worst=[d,k,u,v]});was=all;if(i%50===0)L.push(u.toFixed(2)+':'+e.map(v=>v.toFixed(0)).join('/'))}
 const ok=worst[0]<1.5;if(!ok)bad++;console.log(ok?'  ':'!!',to,above,impact?'step':'talk',ear.x+','+ear.z,'worst step',worst.map(v=>+v.toFixed(2)).join(' '),(!ok||above==='wood'&&ear.x===0)?L.join('  '):'')}
console.log(bad?bad+' jump':'ok');process.exit(bad?1:0)
