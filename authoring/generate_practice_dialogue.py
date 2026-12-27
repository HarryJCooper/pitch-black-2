from pathlib import Path
import subprocess,json
lines={
'cal_intro':'Spatial practice. Four sounds. Press one for left, two for right, three for ahead, four for behind. R repeats the sound. T turns you a quarter turn. Escape returns to the title. Take your time.',
'cal_correct':'Correct.',
'cal_wrong':'Not quite. Listen to it again.',
'cal_end':'Practice complete. Use your preferred headphones and a comfortable volume. You can repeat this check whenever you like.',
'cal_turn':'You have turned right a quarter turn. The source stays in the same place.',
'cal_left':'The sound was to your left.',
'cal_right':'The sound was to your right.',
'cal_front':'The sound was ahead of you.',
'cal_back':'The sound was behind you.',
}
root=Path('/tmp/pb2-living-voices');p=Path('audio/scene13.mp3');off=p.stat().st_size
with Path('data.js').open('a')as f,p.open('ab')as a:
 for k,line in lines.items():
  wav=root/(k+'.aiff');mp3=root/(k+'.mp3');subprocess.run(['say','-v','Daniel','-r','182','-o',str(wav),line],check=True)
  subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-af','highpass=f=95,volume=-1dB','-ar','44100','-ac','1','-b:a','80k',str(mp3)],check=True)
  b=mp3.read_bytes();a.write(b);f.write(f'PB.lines[{json.dumps(k)}] = ["sys", {json.dumps(line)}];\nPB.index["v_{k}"] = [12,{off},{len(b)}];\n');off+=len(b)
