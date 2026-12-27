from pathlib import Path
import json,subprocess
lines={
'lw_intro':('sys','Daniel','Explore at your own pace. Press Interact, or E, when someone calls to you. The arcade tune is your main landmark.'),
'lw_sellerCall':('seller','Moira','You there! Lost my change near the cart down the alley. Can you help?'),
'lw_helpChoice':('sys','Daniel','Left, help the seller. Right, leave her to it.'),
'lw_coinhunt':('seller','Moira','Listen for the coins rolling by the cart. Bring them back to me.'),
'lw_return':('sys','Daniel','Found the coins. Follow the seller’s voice back to the stall.'),
'lw_reward':('seller','Moira','Thank you, love. Slater’s password is: the night has ears. Take a spare pebble too. Those wardens hear everything. A distraction might come in handy.'),
'lw_gossip':('seller','Moira','They say the wardens count every footstep. I wish they’d count my missing wages.'),
'lw_courierChoice':('sys','Daniel','Two leads. Left, overhear a conversation at the fountain. Right, follow the courier with the jangling keys.'),
'lw_useClue':('sys','Daniel','You have the seller’s password. Left, use it now. Right, explore another way to learn it.'),
'lw_tail':('sys','Daniel','Follow the courier’s jangling keys. Stay a few steps back. At corners, the courier waits for the cart to pass.'),
'lw_wait':('courier','Daniel','Wait. That cart is blocking the passage again.'),
'lw_password':('courier','Daniel','Tell Slater the delivery is here. The night has ears! Same wretched password as yesterday.'),
'lw_churchIntro':('sys','Daniel','You have two pebbles. During a quiet moment, throw left or right to distract the closest patrol. Then walk while the sound draws them away. Or wait for a bell.'),
'lw_churchBonus':('sys','Daniel','The seller’s spare pebble gives you one extra distraction.'),
'lw_churchThrow':('sys','Daniel','Move now, while the guard is distracted.'),
'lw_churchEmpty':('sys','Daniel','No pebbles left. Wait for the bell.'),
'lw_archive':('sys','Daniel','This little archive was sealed off. Listen to the faint clinking and take a moment to explore.'),
'lw_clue':('seller','Moira','The street keeps secrets, if you know where to listen.'),
}
root=Path('/tmp/pb2-living-voices');root.mkdir(exist_ok=True)
pack=b''; entries=[]
for k,(who,voice,line) in lines.items():
 a=root/(k+'.aiff');m=root/(k+'.mp3')
 subprocess.run(['say','-v',voice,'-r','180','-o',str(a),line],check=True)
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(a),'-af','highpass=f=95,volume=-1dB','-ar','44100','-ac','1','-b:a','80k',str(m)],check=True)
 b=m.read_bytes();entries.append((k,who,line,len(pack),len(b)));pack+=b
Path('audio/scene13.mp3').write_bytes(pack)
with Path('data.js').open('a') as f:
 f.write('\n// Original living-world spoken guidance and new characters.\n')
 for k,who,line,off,size in entries:
  f.write(f'PB.lines[{json.dumps(k)}] = [{json.dumps(who)}, {json.dumps(line)}];\nPB.index["v_{k}"] = [12, {off}, {size}];\n')
print('Voice pack',len(pack),'bytes',len(entries),'lines')
