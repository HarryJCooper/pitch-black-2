// A short sound in several rooms, played the way the game plays one. Each room must ring for as long as it was traced to.
// Everything on the way is the game's own: getting the place ready, going in, PB.play and the master volume.
'use strict';
const phone=require('./phone.cjs');
phone(11,async({page,assert,mode})=>{
  await mode('walk');
  const rows=await page.evaluate(async()=>{
    const PLACES=[   // name, the shape its chapter gives it, floor, room
      ['Pump floor',[-7,7,-10,3],'metal',[2.4,.6,2500,.06]],['Long ossuary',[-5,5,-13,3],'grit',[2.5,.55,1700,.045]],
      ['Registry corridors',[-3,3,-14,3],'stone',[.63,.24,2150,.014]],['Safe chamber',[-5,5,-9,3],'stone',[.84,.23,1950,.016]],
      ['Padded passage',[-2,2,-12,3],'soft',[.4,.1,2000,.012]],['Stone archive',[-5,5,-10,3],'stone',[.65,.3,2250,.03]],['Entrance passage',[-6,6,-12,3],'stone',[1.2,.55,5600,.022]]];
    const sleep=s=>new Promise(r=>setTimeout(r,s*1000));
    const c=PB.ctx,code='registerProcessor("tap",class extends AudioWorkletProcessor{process([i]){if(i[0])this.port.postMessage([i[0].slice(),(i[1]||i[0]).slice(),currentTime]);return true}})';
    await c.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
    const read=async n=>(await (await fetch('pb3d/'+n+'.json')).json()).rooms,index={...await read('echoes-ep2'),...await read('echoes-ep2-life')},clip='slap0',out=[];
    PB.cancel();PB.silence(.05);await sleep(.5);
    // the first time a control comes up the world waits while it is explained, and nothing sounds until that is over
    const taught=async()=>{for(let i=0;i<300&&PB.isFrozen();i++)await sleep(.1);if(PB.isFrozen())throw Error('the game never went on');};
    await PB.need([clip]);PB.map=null;PB.state.map=null;
    for(const [name,[a,b,z0,z1],surface,room] of PLACES)for(const far of [2,8]){
      const options={rects:[[a,b,z0,z1]],zones:[{name,test:()=>true,surface,room}],brief:name+far};
      Object.assign(PB.me,{x:0,z:1,h:0});await PB.acoustics.ready('ground-map',options);PB.acoustics.enter('ground-map',options);await sleep(1.2);await taught();
      const tap=new AudioWorkletNode(c,'tap'),got=[];tap.port.onmessage=e=>got.push(e.data);PB.mixer.master.connect(tap);await sleep(.1);
      const at=c.currentTime;PB.play(clip,{x:0,z:1-far,g:1,ref:3,mode:'world'});await sleep(3.4);PB.mixer.master.disconnect(tap);
      // 500 Hz to 2 kHz, summed backwards, and how fast that falls once the clip itself is over
      const all=got.filter(g=>g[2]>=at),n=all.length*128,sr=c.sampleRate,e=new Float64Array(n);
      for(const ear of [0,1]){/* cut off steeply below: a room's own low notes last longer than this */let l=0;const h=[0,0,0,0],kl=1-Math.exp(-2*Math.PI*2000/sr),kh=1-Math.exp(-2*Math.PI*350/sr);for(let i=0;i<n;i++){l+=kl*(all[i>>7][ear][i&127]-l);let v=l;for(let k=0;k<4;k++){h[k]+=kh*(v-h[k]);v-=h[k];}e[i]+=v*v;}}
      const from=Math.round(.34*sr);let sum=0;const back=new Float64Array(n);for(let i=n-1;i>=0;i--){sum+=e[i];back[i]=sum;}
      const db=i=>10*Math.log10(back[i]/back[from]+1e-12),when=d=>{let i=from;while(i<n&&db(i)>-d)i++;return (i-from)/sr;};
      let late=0;for(let i=Math.round(.62*sr);i<n;i++)late+=e[i];
      out.push({name,far,traced:(index[name+' (2)']||index[name]).rings[1],rings:+(60*(when(22)-when(4))/18).toFixed(2),late:+(10*Math.log10(late/back[0]+1e-12)).toFixed(1),state:PB.acoustics.status(),failed:PB.acoustics.failed||''});
    }
    return out;
  });
  for(const r of rows)console.log(r.name.padEnd(20),r.far+' m','traced',r.traced,'rings',r.rings,'after .62 s',r.late,'dB',r.failed);
  for(const r of rows){assert.equal(r.failed,'');assert.ok(r.rings>r.traced*.65&&r.rings<r.traced*1.5+.15,`${r.name} should ring for ${r.traced} s and rings for ${r.rings}`);}
});
