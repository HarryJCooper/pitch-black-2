import json,subprocess,os,soundfile as sf
from scipy.signal import butter,sosfiltfilt
M={'door_church0':('door_heavy_392232_0','Latch, then a heavy old wooden church door'),'door_church1':('door_heavy_392233_0','The same kind of door from inside, opened and shut hard'),
'door_shut0':('door_heavy_614574_0','A heavy door closing'),**{f'door_wood{k}':(f'door_heavy_451837_{k}','An ill-fitting heavy wooden door pulled and shut') for k in range(4)},
**{f'door_prison{k}':(f'door_heavy_407318_{k}','A heavy metal cell door: latch, swing, thud') for k in range(3)},
**{f'hatch_metal{k}':(f'hatch_488221_{k}','A small old metal hatch in a basement') for k in range(4)},
**{f'gate_metal{k}':(f'hatch_476122_{k}','A metal gate') for k in range(2)},'metal_unlock':('hatch_469627_0','A metal door being unlocked'),'metal_open':('hatch_469628_0','A metal door being opened'),
'lock_key':('latch_393986_0','A key turned in a lock and pulled out'),'latch_lever':('latch_322432_0','A lever latch opening'),**{f'bolt{k}':(f'latch_537740_{k}','A deadbolt') for k in range(4)},
**{f'chain_handle{k}':(f'chain_162156_{k}','A metal chain handled') for k in range(5)},**{f'chain_drag{k}':(f'chain_455078_{k}','A heavy chain dragged') for k in range(4)},'chain_rattle':('chain_209380_0','A chain rattled'),
**{f'knock_door{k}':(f'knock_181923_{k}','Knuckles on a door') for k in range(6)},'bricks_fall':('rubble_542330_0','Bricks falling'),**{f'brick_tumble{k}':(f'rubble_475283_{k}','A brick tumbling on concrete') for k in range(4)},
**{f'rocks_fall{k}':(f'rubble_461430_{k}','Rocks falling') for k in range(4)},'stone_debris0':('rubble_569505_0','Stone breaking up'),'stone_debris1':('rubble_569506_0','Stone breaking up'),
'pail_creak':('pail_433750_0','A creaky bucket'),**{f'pail_set{k}':(f'pail_451901_{k}','An empty metal mop bucket picked up and put down') for k in range(4)},'pour_sink':('pour_367689_0','Water poured into a sink')}
o={}
for n,(f,d) in M.items():
    p=f'new/shot/{f}.wav'
    if not os.path.exists(p):print('missing',f);continue
    x,R=sf.read(p);x=sosfiltfilt(butter(2,50/(R/2),'high',output='sos'),x);sf.write(f'new/final/{n}.wav',(x/abs(x).max()*.7).astype('float32'),R,subtype='PCM_24');o[n]=dict(id=int(f.split('_')[-2]),edit=d+'. One event, trimmed',secs=round(len(x)/R,1))
json.dump(o,open('new/final/more.json','w'),indent=1);print(len(o))
