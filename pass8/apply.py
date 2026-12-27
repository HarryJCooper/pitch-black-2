from pathlib import Path
import re
R=Path(__file__).resolve().parent.parent
def sub(s,a,b,n=1):
    assert s.count(a)==n,(s.count(a),a[:90]); return s.replace(a,b)
g=(R/'game.js').read_text(); T=lambda f:(R/'pass8'/f).read_text()
i=g.index("SC.push({ name: 'The ride'"); j=g.index("} });",i); g=g[:i]+T('ride.js.txt')+g[j:]
g=sub(g,"function navigateMap(map,",T('steps.js.txt')+"function navigateMap(map,")
g=sub(g,"let foot=0, st=0, bump=0, was=null, pendingZone=null, zoneAt=0, zoom=false;","let foot=0, st=0, bump=0, was=null, pendingZone=null, zoneAt=0, zoom=false, turned=0, walking=false;const loud=Math.sqrt(stepGain/.48);")
g=sub(g,"me.h+=turn*dt*(z?1.1:1.75);","me.h+=turn*dt*(z?1.1:1.75);\n    const floor=map.zone(me.x,me.z);\n    // Turning on the spot scuffs: the only proof, with no picture, that the body moved.\n    if(turn&&!held.F&&!z){turned+=dt;if(turned>.24){turned=-.26;foot^=1;footstep(turn,{surface:floorOf(floor),g:.85*loud,wet:floor?.stepWet??.2,turn:true});}}else if(!turn)turned=.12;")
g=sub(g,"if(!held.F||z){st=0;return;}","if(!held.F||z){if(walking){walking=false;foot^=1;footstep(foot?1:-1,{surface:floorOf(floor),g:.5*loud,wet:floor?.stepWet??.2});}st=0;return;}")
g=sub(g,"if(moved){st-=dt;","if(moved){walking=true;st-=dt;")
g=sub(g,"fx('step'+Math.floor(rnd(0,5)),{fix:true,x:foot?.29:-.29,z:-.1,y:-1.3,g:stepGain,wet:here?.stepWet??.28,rate:here?.rate??1});","footstep(foot?1:-1,{surface:floorOf(here),g:loud,wet:here?.stepWet??.28,rate:here?.rate??1});")
g=sub(g,"play('step' + Math.floor(rnd(0, 5)), { fix: true, x: foot ? .3 : -.3, y: -1.4, z: -.1, g:ringing||t<distraction?.30:.95,ref:3,wet:ringing?.15:1,rate:sections[section].rate });","footstep(foot?1:-1,{surface:section===3?'wood':'stone',g:ringing||t<distraction?.62:1.25,wet:ringing?.15:.7,rate:sections[section].rate});")
g=sub(g,"fx('step' + Math.floor(rnd(0, 5)), { fix: true, x: side * .3, y: -1.4, z: -.1, g: W.run ? .9 : (wrapped?.39:.6)*(world.sluiceOpened?.72:1), wet: W.run?.6:world.sluiceOpened?.22:.6, ref: 3 });","footstep(side,{surface:wrapped?'soft':world.sluiceOpened?'grit':'wet',g:W.run?1.25:.95,wet:W.run?.5:world.sluiceOpened?.22:.5});")
g=sub(g,"me_(pick(['step0','step1']),.35);","A.stepSide=-(A.stepSide||1);footstep(A.stepSide,{surface:'stone',g:.72,wet:.1});")
g=sub(g,"stepAt:0,enemyStepAt:0,","stepAt:0,stepSide:1,enemyStepAt:0,")
g=sub(g,"play,fx,me_,put,tick,wait,until,rel,acousticMap,navigateMap,","play,fx,footstep,me_,put,tick,wait,until,rel,acousticMap,navigateMap,")
# every chapter carries every floor: three megabytes, and no list to forget
g=sub(g,"const names = [...new Set(SC[i].need())];","const names = [...new Set([...SC[i].need(),...STEP_CLIPS])];")
g=sub(g,"PB.fetchAll([...new Set(SC[next].need())])","PB.fetchAll([...new Set([...SC[next].need(),...STEP_CLIPS])])")
(R/'game.js').write_text(g)
a=(R/'epic-part-a.js').read_text()
a=sub(a,"say,bark,play,fx,me_","say,bark,play,fx,footstep,me_")
a=sub(a,"fx('boot'+(q.done%5),fixed(q.lane-1,-.15,.39,.08));","q.foot=-(q.foot||1);footstep(q.foot,{surface:'grit',g:.95,wet:.08});")
a=sub(a,"fx('step'+(w().done%5),fixed(0,-.1,.36,.18));","w().foot=-(w().foot||1);footstep(w().foot,{surface:'stone',g:.9,wet:.18});")
a=sub(a,"fx('ep_hatch',{x:0,z:1.7,g:.93,wet:.55});await wait(.20);","fx('ep_hatch',{x:0,z:1.7,g:.93,wet:.55});await wait(.55);\n    for(let i=0;i<4;i++){footstep(i%2?1:-1,{surface:'metal',g:1.0,wet:.5,rate:.97});await wait(.46);}")
(R/'epic-part-a.js').write_text(a)
c=(R/'epic-part-c.js').read_text()
c=sub(c,"function stepAt(x,z,quiet=false,terrain=boot){return fx(pick(terrain),{mode:'poi',x,z,g:quiet?.18:.55,wet:.25,ref:1.5,rate:rnd(.92,1.08)});}","let stepSide=1;function stepAt(x,z,quiet=false,terrain=boot){stepSide=-stepSide;return footstep(stepSide,{surface:terrain===boot?'metal':terrain===foot?'stone':'wet',g:quiet?.5:1,wet:.25});}")
c=sub(c,"fx(pick(boot),{fix:true,x:serviceFoot?.25:-.25,z:-.1,y:-1.3,g:crouch?.18:.45,wet:.12,rate:1.09});","footstep(serviceFoot?1:-1,{surface:'metal',g:crouch?.45:.9,wet:.12,rate:1.04});")
c=sub(c,"say,bark,play,fx,me_","say,bark,play,fx,footstep,me_")
(R/'epic-part-c.js').write_text(c)
