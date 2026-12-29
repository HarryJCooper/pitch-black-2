import json,sys
from pathlib import Path
O=Path(sys.argv[1]);S=json.load(open(''+str(Path(__file__).parent)+'/sets.json'));Q=[r for u in('tuning','kept-back') for r in json.load(open(O/'scenes'/u/'index.json'))];X=json.load(open(O/'tuning/index.json'))+json.load(open(O/'kept-back/index.json'))
t=["# Real places, for judging the echo engine","",f"{len(X)} recordings from {len({r['space'] for r in X})} real spaces, and {len(Q)} scenes of people talking, walking, and using doors. All may be used commercially with a credit. They are for checking only and don't ship in any game.","",
"- `tuning/`: use freely to improve the engine.","- `kept-back/`: never tune on these or listen to them while working on the engine. The sound tools thread scores the engine on them and reports only the score.","- Each folder's `index.json` says, for every file: kind of place, size or volume, distance, positions in metres, walls, how it was made. Anything missing was not published.",
"- 48 kHz FLAC. One channel is a plain microphone, two are a dummy head's ears. Each starts 5 ms before the first sound to arrive. `arrives_ms` is when that was in the original file. Loudness is comparable inside a set, not between sets.",
"- `scenes/` holds things really happening instead of clicks, split the same way. `locata`: people talking while they walk, and while you walk too, heard at a dummy head's ears, with the dry voice from a microphone at each mouth (`-dry.flac`, one channel a talker) and a `.json` saying where everyone was and faced, 20 times a second, in the engine's own axes (x right, z towards you, heading 0 is -z, positive turns right, radians). `facing`: one real person speaking one metre away, turned towards you or away. `starss`: real footsteps, doors, claps and knocks in 13 real rooms, each alone, with where it was ten times a second and how many metres off (`source` in the `.json`); no dry sound.",
"- `python3 soundcheck/real/build.py` on branch `sound-report` of pitch-black-2 makes this folder.","","## Credits and licences","","| Set | What | By | Licence | Checked |","|---|---|---|---|---|"]
n={}
for r in X+Q:n[r['set']]=n.get(r['set'],0)+1
for k,v in S.items():
    if k in n:t.append(f"| {k} ({n[k]}) | [{v['title']}]({v['link']}) | {v['by']} | {v['licence']} | {v['checked']} |")
t+=["","Changed from the originals: cut to length, converted to 48 kHz, one or two channels kept, level set.","","## Left out",""]+[f"- {k}: {v}." for k,v in S['left_out'].items()]
t+=["","## What the recordings can't tell you","","- Loudspeakers and microphones colour them below about 100 Hz and above about 10 kHz.","- A cardioid pair or a dummy head hears less from behind than a plain microphone.","- A one-speaker sweep is aimed; a dodecahedron or `4way` one goes out all round. `made` says which.","- `facing` came from ears in a real person's head, in a quiet room nobody describes."]
(O/'README.md').write_text('\n'.join(t)+'\n')
