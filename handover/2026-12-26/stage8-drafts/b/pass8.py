from pathlib import Path
p=Path('epic-part-b.js');s=p.read_text()
def R(a,b):
 global s
 assert s.count(a)==1,(a[:90],s.count(a));s=s.replace(a,b)
# Existing beds respond at true room boundaries; no random sound spawns.
R("  const SIDES=new WeakMap();", """  const SIDES=new WeakMap(),ZONE_MIXES=new WeakMap();
  // Local, stage-aware ambient balance. Position and occlusion still come
  // from the real emitter; this only keeps competing distant beds from
  // flattening the space. These updates run only while freely walking.
  const mixAt=(w,z)=>{if(z)ZONE_MIXES.get(w)?.(z.name);};""")
R("S.aid=hint;mode('walk');};", "S.aid=hint;mode('walk');mixAt(w,map.zone(PB.me.x,PB.me.z));};")
R("PB.setRoom(...z.room);w.zone=z.name;onJourney(z);", "PB.setRoom(...z.room);w.zone=z.name;mixAt(w,z);onJourney(z);")
# Archive physical stamps, risk and material distinction.
R("""        if(p.k===sealKeys[index]){fx('ep_shutter',{fix:true,x:i===0?-.38:.25,z:-.77,g:i===0?.43:.68,wet:.07,rate:i===0?1.22:.78});await wait(i===0?.29:.48);break;}""",
"""        if(p.k===sealKeys[index]){
          // Wax/stamp contact is close and dry; a small catch or the final
          // heavy drawer answers in the world. This replaces repeated
          // identical latch gestures without lengthening the puzzle.
          const final=i===rounds-1;
          fx('ns3_correction_stamp',{fix:true,x:-.24,z:-.47,g:.36,wet:.035,rate:1.08});await wait(.10);
          fx(final?'ns3_shutter_slide':'ep_shutter',{fix:true,x:final?.25:-.38,z:-.77,g:final?.65:.43,wet:final?.11:.07,rate:final?.82:1.22});
          await wait(i===0?.19:.38);break;
        }""")
R("const beds=[worldCue('lw_vault',-28,-20,{mode:'world',g:.17,ref:10,wet:.16})];", """const beds=[worldCue('lw_vault',-28,-20,{mode:'world',g:.13,ref:9,wet:.13})];
    ZONE_MIXES.set(w,name=>{
      // Oppressive little registry: paper-lined stacks absorb the machine
      // hum. The open staff passage is almost silent; the audit alarm, if
      // invoked, remains the sole dominant mechanical sound.
      const hum={'Duplicate desk':.040,'Dry registry':.095,'Ledger stacks':.055,'Dispatch annex':.13,'Staff passage':.025,'Registry corridors':.10};
      beds[0].fade(w.auditActive?.035:(hum[name]??.08),.22);
    });""")
R("const alarm=worldCue('ep_alarm_distant',-17,-37,{g:.72,ref:7,wet:.27,mode:'world'});", "w.auditActive=true;const alarm=worldCue('ep_alarm_distant',-17,-37,{g:.72,ref:7,wet:.27,mode:'world'});")
R("at(11,-21,'Audit latch'),'ep_clockwork','nb_r11',{gain:1.12,speed:3.35,stepGain:.44,enterSound:null});", "at(11,-21,'Audit latch'),'ep_clockwork','nb_r11',{gain:1.12,speed:3.35,stepGain:.44,enterSound:null,confirmUse:true,stopDist:1.6});")
R("alarm.stop(.25);await wait(.5);", "alarm.stop(.25);w.auditActive=false;await wait(.5);")
R("need('r','ns3_shutter_slide'", "need('r','ns3_correction_stamp','ns3_shutter_slide'")
# Works architecture priority and graduated foreground by physical zone/state.
R("""      zone((x,z)=>x<-21,'Pump galleries',[2.95,.72,2300,.053],1.02,.54),
      zone((x,z)=>z<-36,'Submerged intake',[3.7,.78,2000,.061],.87,.73),""",
"""      zone((x,z)=>z<-36,'Submerged intake',[3.7,.78,2000,.061],.87,.73),
      zone((x,z)=>x<-21,'Pump galleries',[2.95,.72,2300,.053],1.02,.54),""")
R("""    let streetLife,streetFlow,lowerFlow,servicePump;
    const copied=store.get('epic.registerRubbing',false);""",
"""    let streetLife,streetFlow,lowerFlow,servicePump;
    ZONE_MIXES.set(w,name=>{
      // These are the same three existing fixed emitters, not extra layers.
      // Near the pump hear the low rotating mass; over the bridge hear the
      // overhead machinery; at the cistern the falling water is the scale.
      // Once drained, no zone change is allowed to resurrect the old roar.
      let gains;
      if(w.drainExposed)gains=[.020,.025,.025];
      else if(name==='Service grate')gains=[.17,.045,.030];
      else if(name==='Maintenance bypass')gains=[.125,.04,.022];
      else if(name==='Pump galleries')gains=[w.pressureSet?.26:.43,.075,.055];
      else if(name==='Submerged intake')gains=[.16,.25,.19];
      else if(name==='Drain cistern')gains=[.08,.14,w.waterSet==='lower'?.46:.32];
      else gains=[.19,.26,.12];
      [pump,factory,flood].forEach((src,i)=>src.fade(gains[i],.28));
    });
    const copied=store.get('epic.registerRubbing',false);""")
R("await pressure(w);", "await pressure(w);w.pressureSet=true;")
R("streetFlow=worldCue('ep_flood_amb',2,-21,{mode:'world',y:3,g:.31,ref:4,rate:1.05,wet:.28});", "streetFlow=worldCue('ns5_water_steady',2,-21,{mode:'world',y:3,g:.31,ref:4,rate:1.05,wet:.24,invariant:true});")
R("lowerFlow=worldCue('ep_flood_amb',10,-23,{mode:'world',y:-4,g:.12,ref:4,rate:.81,wet:.46});", "lowerFlow=worldCue('ns5_water_steady',10,-23,{mode:'world',y:-4,g:.12,ref:4,rate:.81,wet:.42,invariant:true});")
R("""      await balance(w,preserve);
      // The chosen policy is audible. Leave the upper route running, or let
      // the upper pipe lose its voice while the lower system surges.
      streetFlow.fade(preserve?.38:.012,.5);lowerFlow.fade(preserve?.34:.58,.45);streetLife.fade(.22,.55);""",
"""      await balance(w,preserve);w.waterSet=preserve?'shared':'lower';
      // The upper pipe is a physical acoustic path to lives above, not
      // merely a volume meter. Closing it seals the water source and makes
      // *the same* far-off people sound occluded, without implying they died.
      streetFlow.fade(preserve?.38:0,.5);lowerFlow.fade(preserve?.34:.58,.45);
      streetLife.occ=preserve?.28:.76;streetLife.fade(preserve?.22:.095,.55);""")
R("""      flood.fade(.08,.24);factory.fade(.05,.2);pump.fade(.06,.2);if(streetLife)streetLife.fade(.035,.2);
      await counterweight(w);""",
"""      flood.fade(.08,.24);factory.fade(.05,.2);pump.fade(.06,.2);
      streetLife?.fade(.025,.2);streetFlow?.fade(0,.18);lowerFlow?.fade(.025,.2);
      await counterweight(w);w.drainExposed=true;""")
# Chapel silence and zone priorities.
R("""      zone((x,z)=>z>8,'Abandoned practice room',[.31,.15,2800,.010],.84,.24),
      zone((x,z)=>x<-22,'Lesson chamber',[.92,.34,3300,.024],.88,.65),
      zone((x,z)=>z<-30,'Long stone aisles',[3.5,.67,2800,.056],.92,.79),
      zone((x,z)=>x>23,'Carved screen alcove',[.53,.28,3000,.014],.84,.42),""",
"""      zone((x,z)=>z>8,'Abandoned practice room',[.31,.15,2800,.010],.84,.24),
      zone((x,z)=>x>=28&&z>=-39&&z<=-30,'Carved screen alcove',[.53,.28,3000,.014],.84,.42),
      zone((x,z)=>z<-30,'Long stone aisles',[3.5,.67,2800,.056],.92,.79),
      zone((x,z)=>x<-22,'Lesson chamber',[.92,.34,3300,.024],.88,.65),
      zone((x,z)=>x>=-12&&x<=-4&&z>=-25&&z<=-19,'Recessed bench',[.44,.21,2750,.012],.82,.27),
      zone((x,z)=>x>23,'Carved screen alcove',[.53,.28,3000,.014],.84,.42),""")
R("""    let thresholdWater;
    const side=discovery(w,map,{""",
"""    let thresholdWater;
    const quietChapel=()=>{
      chapelAir.fade(.012,.2);bell.fade(0,.18);waterBehind.fade(.001,.18);thresholdWater?.fade(0,.18);
    };
    ZONE_MIXES.set(w,name=>{
      // Alternating open stone decay and a close, fabric/wood-lined silence.
      // The diverted water remains an honest local trace near the threshold,
      // not a constant wet noise across the entire sanctuary.
      const mix={
        'Abandoned practice room':[.018,.008,.004,.24],
        'Low stone passage':[.015,.028,.002,0],
        'Lesson chamber':[.045,.025,.002,.004],
        'Long stone aisles':[.090,.065,.001,.008],
        'Recessed bench':[.018,.012,.002,.004],
        'Carved screen alcove':[.025,.025,.002,.028],
        'Silent vestry':[.030,.028,diverted?.028:.006,.035]
      }[name]||[.02,.02,.002,.01];
      chapelAir.fade(mix[0],.22);bell.fade(w.exitGuideActive?0:mix[1],.22);
      waterBehind.fade(mix[2],.25);thresholdWater?.fade(mix[3],.25);
    });
    const side=discovery(w,map,{""")
R("waterBehind.fade(.009,1.05);", "waterBehind.fade(diverted?.025:.005,1.05);")
R("chapelAir.fade(.017,.2);bell.fade(.016,.2);waterBehind.fade(.002,.15);await echoPuzzle(w);", "quietChapel();await echoPuzzle(w);")
R("bell.fade(.014,.18);await bearing(w);", "quietChapel();await bearing(w);")
R("bell.fade(0,.18);await beat(line('c',25),.04);", """// The cylinder is covered whether heard or respected. One small
      // physical movement instead of a generic completion chime. The scene
      // remains hushed until the player takes the onward path.
      fx('ns3_screen_latch',{fix:true,x:.28,z:-.54,g:.19,wet:.035,rate:1.16});
      w.exitGuideActive=true;quietChapel();await beat(line('c',25),.04);""")
p.write_text(s)
