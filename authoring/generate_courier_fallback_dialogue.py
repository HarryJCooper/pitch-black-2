from pathlib import Path
import subprocess,json
lines={'lw_courierEscape':'You can press Interact at any time to choose a different approach.','lw_courierOffer':'Left, keep following the courier. Right, go to the fountain instead.'}
root=Path('/tmp/pb2-living-voices');p=Path('audio/scene13.mp3');off=p.stat().st_size
with Path('data.js').open('a')as f,p.open('ab')as a:
 for k,line in lines.items():
  wav=root/(k+'.aiff');mp3=root/(k+'.mp3');subprocess.run(['say','-v','Daniel','-r','182','-o',str(wav),line],check=True);subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-af','highpass=f=95,volume=-1dB','-ar','44100','-ac','1','-b:a','80k',str(mp3)],check=True)
  b=mp3.read_bytes();a.write(b);f.write(f'PB.lines[{json.dumps(k)}] = ["sys", {json.dumps(line)}];\nPB.index["v_{k}"] = [12,{off},{len(b)}];\n');off+=len(b)
