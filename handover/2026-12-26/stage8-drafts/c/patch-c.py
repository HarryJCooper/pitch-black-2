from pathlib import Path
p=Path('/tmp/pb2-night-pass8-c/epic-part-c.js');s=p.read_text()
def rep(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b,1)
# Pressure: steady broad-spectrum hiss only where real vent is active, and
# genuine continuous rushing water along the wet gallery's physical left wall.
rep("wet:big?.72:still?.12:.42})}));", "wet:big?.72:still?.12:.42}),hissSrc:play('ns4_pressure_high',{loop:true,x:steamSide*(big?6.2:4),z:-len*p,y:big?-2:0,g:0,ref:big?7:5,wet:big?.28:.14,rate:i?.96:1.03})}));")
rep("const waters=[];const wetPockets", """const waterFlow=section===1?play('ns5_water_steady',{loop:true,x:-3.5,z:-2,y:-.4,g:.18,ref:3.2,wet:.18,mode:'poi'}):null;
   const waters=[];const wetPockets""")
rep("vent.src.g=active?(big?1.42:still?.38:1.0):still?.018:.12;", "vent.src.g=active?(big?1.42:still?.38:1.0):still?.018:.12;vent.hissSrc.g=active?(still?.045:big?.13:.10)*(inRecess||onService?.40:1):0;")
# y source location models closest point of continuous flow along actual wall,
# never a pseudo-directional destination attached to head.
rep("const wetSide=section===1&&x<(allocation==='lower'?-.65:allocation==='shared'?-1.8:-1.15), cover=hiss||wetSide;", """const wetSide=section===1&&x<(allocation==='lower'?-.65:allocation==='shared'?-1.8:-1.15), cover=hiss||wetSide;
       if(waterFlow){waterFlow.z=-clamp(y,2,len-2);waterFlow.y=onService?-3.3:-.45;waterFlow.g=(allocation==='lower'?.30:allocation==='shared'?.16:.23)*(onService?.43:inRecess?.30:1);}""")
rep("vents.forEach(v=>v.src.y=-2.4)", "vents.forEach(v=>{v.src.y=-2.4;v.hissSrc.y=-2.4;})")
rep("vents.forEach(v=>v.src.y=0)", "vents.forEach(v=>{v.src.y=0;v.hissSrc.y=0;})")
rep("silenceLocal([...vents.map(v=>v.src),...waters,hatch,clue,machine])", "silenceLocal([...vents.flatMap(v=>[v.src,v.hissSrc]),...waters,hatch,clue,machine,waterFlow])")
rep("'ns6_hatch_locator','ep_waterpump','ep_valve_clunk'", "'ns6_hatch_locator','ns4_pressure_high','ns5_water_steady','ep_waterpump','ep_valve_clunk'")
# Tower local optional physical clues: short, drying Foley events as sparse
# one-shots rather than perpetual reset-to-attack loops. Only the steady wind
# anchor stays continuous. Doorway radiates a pulse only when actual source
# is occluded; no simultaneous duplicate pulse.
rep("""const sources=spaces.map(v=>({...v,done:false,src:play(v.n,{x:v.x,z:v.z,loop:true,mode:'poi',g:1.15,ref:7,wet:.07}),leak:play(v.n,{...v.mouth,loop:true,mode:'poi',g:.2,ref:5,wet:.07}),leak2:v.mouth2?play(v.n,{...v.mouth2,loop:true,mode:'poi',g:0,ref:5,wet:.06}):null}));""",
"""const sources=spaces.map((v,i)=>{const steady=v.id==='tower-wind-flag';return {...v,done:false,steady,nextCue:PB.now()+i*.83,src:steady?play(v.n,{x:v.x,z:v.z,loop:true,mode:'poi',g:0,ref:7,wet:.07}):null,leak:steady?play(v.n,{...v.mouth,loop:true,mode:'poi',g:0,ref:5,wet:.07}):null,leak2:v.mouth2?play(v.n,{...v.mouth2,loop:true,mode:'poi',g:0,ref:5,wet:.06}):null};});""")
rep("""const flag=v.id==='tower-wind-flag',leakGain=flag?.20:.34;v.src.g=S.mode==='walk'?(flag?.42:1.15):.04;const occluded=S.mode==='walk'&&!map.sight(PB.me,v);v.leak.g=occluded?leakGain:0;if(v.leak2)v.leak2.g=occluded?leakGain:0;
     if(v.id==='tower-wind-flag'""",
"""const walking=S.mode==='walk',flag=v.id==='tower-wind-flag',occluded=walking&&!map.sight(PB.me,v);
     if(v.steady){v.src.g=walking?.42:.04;v.leak.g=occluded?.20:0;if(v.leak2)v.leak2.g=occluded?.20:0;}
     else if(walking&&t>=v.nextCue&&PB.focus<.18){
       v.src?.stop(.12);const q=occluded?v.mouth:v;v.src=play(v.n,{x:q.x,z:q.z,mode:'poi',skipMap:occluded,g:occluded?.42:1.12,ref:occluded?5:7,wet:.07});
       v.nextCue=t+(v.src.dur||2.5)+rnd(1.1,2.3);
     }else if(!walking){v.src?.stop(.10);v.src=null;}
     if(v.id==='tower-wind-flag'""")
# make spacious bell strokes intermittent not 3s loop. Only safe free-walk;
# lower railway held steady. Stop on speech/discovery/exit.
rep("""const below=[play('ep_rail_amb',{loop:true,x:-13,z:-22,y:-20,g:.52,ref:10,wet:.04}),play('ep_bell_air',{loop:true,x:17,z:-18,y:-14,g:.44,ref:9,wet:.035})];""",
"""const below=[play('ep_rail_amb',{loop:true,x:-13,z:-22,y:-20,g:.52,ref:10,wet:.04})];
   let bell=null,nextBell=PB.now()+3.5;const bellTick=tick((dt,t)=>{if(S.mode!=='walk'){bell?.stop(.18);bell=null;return;}if(t>=nextBell&&PB.focus<.18){bell?.stop(.15);bell=play('ep_bell_air',{x:17,z:-18,y:-14,g:.32,ref:9,wet:.035});nextBell=t+rnd(10,14);}});""")
rep("v.src.stop(.15);v.leak.stop(.15);v.leak2?.stop(.15);panel.fade", "v.src?.stop(.15);v.leak?.stop(.15);v.leak2?.stop(.15);bell?.stop(.12);panel.fade")
rep("below.forEach(v=>v.stop(.15));leaks();sources.forEach(v=>{v.src.stop(.15);v.leak.stop(.15);v.leak2?.stop(.15);})", "below.forEach(v=>v.stop(.15));bellTick();bell?.stop(.14);leaks();sources.forEach(v=>{v.src?.stop(.15);v.leak?.stop(.15);v.leak2?.stop(.15);})")
# Outer city bed not another identical repeated bell. Low far field and
# independent deck tolls. Steady radio carrier contrasts optional receiver.
rep("const air=play('ep_bell_air',{loop:true,x:16,z:-18,y:-18,g:.38,ref:10,wet:.03}),radio=play('ep_comms_static',{loop:true,fix:true,x:.5,z:-.2,g:.07,wet:.01});", "const air=play('ep_rail_amb',{loop:true,x:16,z:-18,y:-18,g:.075,ref:10,wet:.03,rate:.94}),radio=play('ns6_radio_carrier',{loop:true,fix:true,x:.5,z:-.2,g:.055,wet:.01});")
rep("'ep_bell_air','ep_comms_static','ep_wind_tower','ep_rail_amb'", "'ep_bell_air','ep_comms_static','ns6_radio_carrier','ep_wind_tower','ep_rail_amb'")
# Hand escape: natural continuous water instead of repeated rise/reset. Different
# depth and reflections for separate sections, directional tap untouched.
rep("""put(0,0);PB.setRoom(2.4,.58,2100,.08);
    const water=play('ep_water_rise',{loop:true,x:0,z:-8,y:-1,g:.48,ref:5,wet:.49});""",
"""put(0,0);PB.setRoom(...(i===0?[1.35,.38,2700,.045]:[2.6,.57,1850,.07]));
    const water=play('ns5_water_steady',{loop:true,x:i===0?.8:-1.2,z:-len*.58,y:i===0?-1.8:-3.0,g:i===0?.24:.31,ref:5,wet:i===0?.28:.40});""")
rep("put(x,-y);ch.z=-Math.min(len,y+3);Object.assign(world", "put(x,-y);ch.z=-Math.min(len,y+3);ch.g=committed?.47:canTap?.34:.12;Object.assign(world")
# Yard crane's mechanically moving source has stable roll, not repeating
# near-silent train pass envelope whose phase didn't match crossing timer.
rep("motor=play('ep_train_pass',{loop:true,x:-8,z:-6,g:.64,ref:6,mode:'poi',wet:.09});", "motor=play('ns4_train_roll',{loop:true,x:-8,z:-6,g:.52,ref:6,mode:'poi',wet:.09});")
rep("motor.g=open?(hold?.025:.14):1.1;", "motor.g=open?(hold?.025:.10):.88;")
rep("const crane=play('ep_train_pass',{x:-3.5,z:-len*.57,g:.68,ref:4,loop:true,wet:.18});", "const crane=play('ns4_train_roll',{x:-3.5,z:-len*.57,g:.48,ref:4,loop:true,wet:.14});")
rep("const opening=play('ep_platform_creak',{x:2.2,z:-8.3,loop:true,mode:'poi',g:.38,ref:4,wet:.08});", "let opening=null,nextCreak=PB.now()+.6;")
rep("if(blockedSince>=0)blockedSince+=dt;});", "if(blockedSince>=0)blockedSince+=dt;nextCreak+=dt;});")
rep("crane.g=.42+.26*Math.sin(t*.8)**2;opening.g=y<len*.45?.38:0;", """crane.g=.30+.20*Math.sin(t*.8)**2;
     if(y<len*.45&&t>=nextCreak&&PB.focus<.18){opening?.stop(.1);opening=play('ep_platform_creak',{x:2.2,z:-8.3,mode:'poi',g:.31,ref:4,wet:.08});nextCreak=t+(opening.dur||3)+rnd(1.5,2.8);}else if(y>=len*.45){opening?.stop(.14);opening=null;}""")
# Outer bells strike once now and again sparsely in noninteractive moments,
# not a continuous 3.2-second loop over Charlie's critical taps.
rep("PB.setRoom(2,.52,3500,.09);const bells=play('ep_bell_air',{loop:true,mode:'bed',g:.32});", """PB.setRoom(2,.52,3500,.09);
      let bells=play('ep_bell_air',{x:-4,z:-8,y:5,g:.28,wet:.36,ref:6}),nextBell=PB.now()+8,bellGain=.23;
      const bellTick=tick((dt,t)=>{const safe=S.mode==='none'||S.mode==='skip';if(!safe){bells?.stop(.15);bells=null;return;}if(t>=nextBell&&PB.focus<.18&&bellGain>.02){bells=play('ep_bell_air',{x:-4,z:-8,y:5,g:bellGain,wet:.32,ref:6});nextBell=t+rnd(9,13);}});
      try{""")
rep("await catches();bells.fade(.17,.7);", "await catches();bellGain=.12;bells?.fade(.10,.3);")
rep("await handRail();bells.fade(.04,.6);await sayc('h20',charPos);bells.stop(.45);", "await handRail();bellGain=.015;bells?.fade(.015,.35);await sayc('h20',charPos);\n      }finally{bellTick();bells?.stop(.3);}")
rep("const yard=play('ep_rail_amb',{loop:true,mode:'bed',g:.35});", "const yard=play('ep_rail_amb',{loop:true,mode:'bed',g:.085,rate:.95});")
rep("'ep_rail_amb','ep_water_rise','ep_train_pass','ep_cross_signal'", "'ep_rail_amb','ep_water_rise','ns5_water_steady','ep_train_pass','ns4_train_roll','ep_cross_signal'")
p.write_text(s)
