// Is a room as loud as it would be in life? The engine at push 0 is held against recordings of real rooms, so the game has to give
// what the engine gives. A short sound is played at three distances the way the game plays one, then by the engine alone. What
// falls with distance is the sound itself, and what stays is the room.
'use strict';
const phone=require('./phone.cjs');
phone(11,async({page,assert,mode})=>{
  await mode('walk');
  const rows=await page.evaluate(async()=>{
    const PLACES=[   // name, the shape its chapter gives it, floor, room
      ['Pump floor',[-7,7,-10,3],'metal',[2.4,.6,2500,.06]],['Long ossuary',[-5,5,-13,3],'grit',[2.5,.55,1700,.045]],
      ['Registry corridors',[-3,3,-14,3],'stone',[.63,.24,2150,.014]],['Safe chamber',[-5,5,-9,3],'stone',[.84,.23,1950,.016]]];
    let clip=null;const sleep=s=>new Promise(r=>setTimeout(r,s*1000)),c=PB.ctx,out=[];
    await c.audioWorklet.addModule(URL.createObjectURL(new Blob(['registerProcessor("tap",class extends AudioWorkletProcessor{process([i]){if(i[0])this.port.postMessage([i[0].slice(),(i[1]||i[0]).slice(),currentTime]);return true}})'],{type:'text/javascript'})));
    PB.cancel();PB.silence(.05);await sleep(.5);await PB.need(['slap0']);{const v=PB.play('slap0',{g:0,mode:'poi'});clip=v.s.buffer;v.stop(.01);}PB.map=null;PB.state.map=null;
    for(const [name,[a,b,z0,z1],surface,room] of PLACES){
      let V,T,E;const both=[];
      for(const alone of [false,true]){const got={};for(const far of [1,2,8]){
        const options={rects:[[a,b,z0,z1]],zones:[{name,test:()=>true,surface,room}],brief:name+far};
        Object.assign(PB.me,{x:0,z:1,h:0});await PB.acoustics.ready('ground-map',options);PB.acoustics.enter('ground-map',options);await sleep(1);
        const h=PB.acoustics.world.here;let w=null;
        if(alone){w=await PBWorld.create(c,{out:PB.mixer.master,push:0,barriers:0});const spec={...PB.acoustics.place.spec,listener:{x:0,z:1,h:0}};await w.prepare(spec);w.load(spec);w.timer=setInterval(()=>w.frame(.033),33);await sleep(.6);}
        V=h.V;T=h.T[1];E=h.E[1];let sum=0;
        for(const turn of [0,.8,1.57,2.36,3.14,3.93,4.71,5.5]){
          PB.me.h=turn;w?.listener(0,1,turn);await sleep(.3);
          const tap=new AudioWorkletNode(c,'tap'),all=[];tap.port.onmessage=e=>all.push(e.data);PB.mixer.master.connect(tap);await sleep(.05);
          if(w)w.play(clip,{x:0,z:1-far,y:1.6,g:.15*PB.acoustics.LOUD,round:true});else PB.play('slap0',{x:0,z:1-far,y:0,g:.15,ref:1,mode:'poi'});await sleep(Math.min(3,.8+T));PB.mixer.master.disconnect(tap);
          const sr=c.sampleRate,kl=1-Math.exp(-2*Math.PI*2000/sr),kh=1-Math.exp(-2*Math.PI*500/sr);
          for(const ear of [0,1]){let l=0,q=0;for(const m of all)for(const v of m[ear]){l+=kl*(v-l);q+=kh*(l-q);sum+=(l-q)**2;}}
        }
        if(w){clearInterval(w.timer);w.load({});}got[far]=sum;
      }
      const dry=(got[1]-got[8])/(1-1/64),db=v=>+(10*Math.log10(v)).toFixed(1);both.push({dry:db(dry),room:db((got[8]-dry/64)/dry),two:db(got[2]/dry)});}
      out.push({name,V:Math.round(V),T:+T.toFixed(2),game:both[0],engine:both[1],failed:PB.acoustics.failed||''});
    }
    return out;
  });
  for(const r of rows)console.log(JSON.stringify(r));
  for(const r of rows){assert.equal(r.failed,'');for(const k of ['dry','room','two'])assert.ok(Math.abs(r.game[k]-r.engine[k])<1.5,`${r.name}, ${k}: ${r.game[k]} dB in the game and ${r.engine[k]} in the engine`);}
});
