from pathlib import Path
import subprocess,json
lines={
'lw_crowd1':('passer','Moira','Did they close the eastern gate again?'),
'lw_crowd2':('passer','Daniel','Not yet. The wardens are listening from the arches. Keep your voice down.'),
'lw_crowdHelp':('passer','Moira','Someone found the market seller’s change. Good people still live here, then.'),
'lw_crowdBroke':('passer','Daniel','Did you hear the cart wheel? It will break before the night is over.'),
'lw_archiveCall':('archivist','Daniel','Psst. Over here. They’ve forgotten what this place used to be.'),
'lw_archiveStory':('archivist','Daniel','Every name in this room belonged to someone who vanished. They used to write down the dates. Now they don’t even bother.'),
'lw_naveWait':('sys','Daniel','Save your pebble until the bell stops.'),
'lw_nearPerson':('sys','Daniel','Someone is close enough to talk to. Press Interact.'),
}
root=Path('/tmp/pb2-living-voices');pack=Path('audio/scene13.mp3');off=pack.stat().st_size
with Path('data.js').open('a') as f,pack.open('ab') as a:
 for k,(who,voice,line) in lines.items():
  wav=root/(k+'.aiff');mp3=root/(k+'.mp3');subprocess.run(['say','-v',voice,'-r','180','-o',str(wav),line],check=True)
  subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-af','highpass=f=95,volume=-1dB','-ar','44100','-ac','1','-b:a','80k',str(mp3)],check=True)
  b=mp3.read_bytes();a.write(b);f.write(f'PB.lines[{json.dumps(k)}] = [{json.dumps(who)}, {json.dumps(line)}];\nPB.index["v_{k}"] = [12, {off}, {len(b)}];\n');off+=len(b)
print('Additional voices',len(lines),off)
