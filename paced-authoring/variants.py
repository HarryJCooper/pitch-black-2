import pathlib,json,subprocess
p=pathlib.Path('/tmp/pb2-paced-voice');proj=pathlib.Path.home()/'Code/pitch-black-episode-2-paced'
base=json.loads(subprocess.check_output(['node','-e',"const fs=require('fs'),vm=require('vm'),c={PB:{}};vm.createContext(c);vm.runInContext(fs.readFileSync(process.argv[1],'utf8'),c);console.log(JSON.stringify(c.PB.lines))",str(proj/'data.js')]))
variants={
'epaf10':['Let that one go. Follow the strongest rush of water.','Wrong valve. Release it, then listen for the louder pipe.'],
'epar12':['Train! Back to the platform. Wait until it passes.','Too near. Stay on the platform till the track clears.'],
'epal17':['Not quite. I will play the call again.','That sequence was wrong. Listen to it once more.'],
'epal18':['There it is again. Must be the wiring.','I heard that. These old wires play tricks.'],
'epal27':['Keep the last call in mind. Wait for the guard’s boots to pass before taking the arch.','Hold back until those footsteps go by. If you are stopped, remember the last call.'],
'epbr15':['Not that one. Hear the gaps between the groups. We can replay this copy safely.','Try again. Count each group and the silence between them. No alarm on a copy.'],
'epbw07':['Pressure is high. Drain the line.','Too much pressure. Use the drain.'],
'epbw08':['Pressure is low. Open the fill.','Not enough water. Let some into the line.'],
'epbw17':['The lower branch needs water. Open its valve.','Give the lower pipe more flow. Open that valve.'],
'epbw18':['The street branch is running dry. Open its valve a little.','That thin rush is the street supply. Give it more flow.'],
'epbw24':['Let go. Wait for the weight to settle. The gate is safe.','It is slipping. Release the chain. Let the weight settle. We still have the gate.'],
'epbc09':['That call was behind a screen. Listen for the echo tail and how it reaches both ears.','Not the open call. Compare the echo and what you hear in each ear.'],
'epbc18':['That is an echo, not the voice. Turn slowly until it sounds clear and centred.','You are facing a reflection. Turn a little until the voice is clear, straight ahead.'],
'epc_t11':['Did you hear something?','Someone there?'],
'epc_t12':['Halt! Show yourself.','Stay where you are. Where are you?'],
'epc_t14':['Back under the inlet. Breathe. Try the side he is not on.','You are back at the inlet. We know his position. Go the other way.'],
'epc_b8':['Good. That relay is live.','Matched it. The circuit is awake.'],
'epc_b9':['Wrong match, but it is safe. Listen for the same number of knocks.','No harm done. Hear it again and match the knock count.'],
'epc_b19':['Wind changing. Hold the rail till it settles, then move.','Stay on the rail. Let the gust pass before you go.'],
'epc_b21':['The cable caught you. Straighten up and try those steps again.','You are safe on the cable. Get your balance, then retrace the last steps.'],
'epc_h8':['Try the other catch. Let it settle and listen again.','Not that catch. Take a breath, then listen once more.'],
'epc_h15':['Broken rail. Step back and follow my tap.','Stop there. Back one step. Listen for the tapping.'],
'epc_r8':['Crane! Back against the post. Wait till the next opening.','Back to the post. The crane is passing. Wait for a clear opening.'],
'epd37':['Account confirmed. Next recording ready.','That matches the recording. Proceed to the next one.'],
'epd38':['That account does not match the sound. Replay the evidence.','Incorrect account. Listen to the recording again.'],
'cf8':['Take a breath. No timer here. Move, guard, recover, and strike only when you are close.','Steady. Move first, guard, recover your strength, then strike from close range.'],
'cf12':['Another chance. Keep moving. Guard up close, then listen for the opening.','We go again. Use your feet, guard when it gets close, and wait for the opening.'],
'hf':['Straight ahead. Keep going.','Right in front of you. Walk on.'],
'hb':['It is behind you now. Turn around.','You have passed it. Turn back.'],
'hl':['To your left.','Listen left. It is over there.'],
'hr':['To your right.','Listen right. It is over there.'],
}
rows=[];mapping={}
for k,vs in variants.items():
 s=base[k][0];mapping[k]=[]
 for i,t in enumerate(vs,1):
  a=f'av_{k}_{i}';mapping[k].append(a);rows.append({'id':a,'speaker':s,'text':t,'intent':'Short, clear and responsive, natural conversational pace, consistent character. No theatrical exaggeration.','original':k})
(p/'items.json').write_text(json.dumps(rows,indent=2));(p/'mapping.json').write_text(json.dumps(mapping,indent=2))
print(len(mapping),len(rows))
