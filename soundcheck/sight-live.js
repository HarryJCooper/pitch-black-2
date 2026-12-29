/* While a game plays: does any real sound go quiet in plain sight? Add to a page before its own scripts, with window.qaSight(line) taking what it finds.
   Every time the engine is asked what arrives from a sound, this looks for itself whether the two can see each other: in air all the way, and clear
   of props and doorways. Then nothing may be lost but distance and air. One line per place and sound, with the worst loss, and a count of all looked at. */
(()=>{const T=setInterval(()=>{const S=globalThis.PBSpace?.Space;if(!S)return;clearInterval(T);
  const was=S.prototype.arrive,seen=new Map();let looked=0,plain=0,over=0,last=0;
  const R=[[0,0],...[...Array(8).keys()].map(k=>[Math.cos(k*Math.PI/4),Math.sin(k*Math.PI/4)])],M=.2;
  const box=(b,x,z,m)=>x>b.x[0]+m&&x<b.x[1]-m&&z>b.z[0]+m&&z<b.z[1]-m;
  const air=(s,x,z)=>(s.cover?R.every(([a,b])=>s.cover.some(r=>box(r,x+a*M,z+b*M,0))):s.rooms.some(r=>!r.round&&box(r,x,z,M)))&&!s.props.some(p=>box(p,x,z,-M))&&!s.doors.some(d=>box(d.box,x,z,-M));
  const sees=(s,a,b,l)=>{const n=Math.ceil(l/.2);let home=null;for(let i=0;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;if(!air(s,x,z))return false;if(!s.cover){const r=s.at(x,z);if(home&&r!==home)return false;home=r}}return true};
  S.prototype.arrive=function(t,q){const a=was.call(this,t,q);try{looked++;if(Math.random()<.2){const e=t.start,l=Math.hypot(q.x-e.x,q.z-e.z);if(l<40&&sees(this,e,q,l)){plain++;
    const best=Math.min(a.air?a.air.loss[1]+20*Math.log10(Math.max(1,a.air.len)/Math.max(1,l)):99,a.wall?a.wall.loss[1]:99)-.02*(.6+.7*this.push)*l;
    if(best>6){over++;const s=[...(globalThis.PB?.srcs||[])].find(s=>Math.abs(s.x-q.x)<.01&&Math.abs(s.z-q.z)<.01),k=(PB?.state?.scene)+' '+(PB?.state?.area||'')+' '+(s?.n||'?'),w=seen.get(k);if(!w||best>w+6){seen.set(k,best);globalThis.qaSight?.(JSON.stringify({where:k,lost:+best.toFixed(0),ear:[e.x,e.z].map(v=>+v.toFixed(1)),sound:[q.x,q.z].map(v=>+v.toFixed(1))}))}}}}
    if(performance.now()-last>5000){last=performance.now();globalThis.qaSight?.(JSON.stringify({scene:globalThis.PB?.state?.scene,plain,over}))}}catch(e){globalThis.qaSight?.(JSON.stringify({error:String(e)}))}return a}},20)})();
