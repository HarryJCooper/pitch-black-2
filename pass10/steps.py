"""Re-cut whole foot contacts, retaining the quieter heel before the sole.

From the project root run python3 pass10/steps.py DIRECTORY.
Use the original CC0 OGG files in rights/field-recordings.json. Edits are
auditioned as individual WAVs and as intermittent walks in output/steps.
"""
from pathlib import Path

import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter, sosfilt

from field import Field, R, canvas

f = Field(__file__)

# Mark the onset of the shoe in the field recording, in milliseconds.
# Several tile contacts have a much louder slap 55 to 95 ms AFTER the
# back edge lands. A fixed lookback from the peak loses that first sound.
tile = [999,1657,2337,2958,4295,4941,5582,6243,7526,8145,
        9412,10035,10645,11316,11982,13310,13960,14619,15954,16605]
rubber = [888,2155,2939,3912,4682,6490,7470,8477,9468,10389,11358,12250,13108,14949]
leather = [7085,7644,8150,8660,9131,9520,10106,10598,11099,11550,
           12116,12574,13014,13515,13947,14362,14844,17799,19040,19584]
planks = [1584,2690,3200,3742,4279,5340,5951,6470,7026,8113,8590,9118,10214,10680]
carpet = [308,1086,1867,2650,3472,4279,5035,5839,6682,7497,8325,9182,10015,10747]
coat = [850,2515,3264,4065,5670,7921,9429,11801,12506,13275]
concrete = [545,1231,2200,2664,5210,6077,6860,9094,10564,11243]
iron = [2148,2716,3278,3950,5235,5870,6550,7254,8586,9929,10616,11346,12641,14036]
gravel = [1024,2140,3322,4240,6348,7362,8392,9406,10385]
hard = [683,1632,2609,3562,4584,5518,7530,8500,9536,10512,11490,12486,13438,14488]
variation = [.35,-.62,.12,-.29,.23,-.41,.51,-.1,.27,-.18]
timings = {}


def contact(source, marks, index, low=63, high=12500, scale=1., keep=.356):
    start = marks[index % len(marks)] * .001 - .009
    # The high and low edges keep the air and the shoe's weight, with no
    # generated transient. Preserve the roll within the same recording.
    return f.clip(source, start, keep, scale, low, high, -25., .004, min(.126, keep*.39))


def level(x):
    e = sosfilt(butter(2,[125,9500],fs=R,btype='band',output='sos'), x)
    return 10*np.log10(1e-12 + np.sum(e*e)/(.23*R))


def blend(x, y, db, delay):
    return canvas(max(len(x)/R, delay+len(y)/R),
                  (0, x), (delay, y*10**((db+level(x)-level(y))/20)))


def finish(key, audio, db, words):
    x=audio*10**((db-level(audio))/20)
    # Contain the sharpest few samples while keeping the internal order
    # of contact, roll and lift. Check the level after peak control.
    x=.78*np.tanh(x/.78)
    x*=min(10**((db-level(x))/20),.824/np.max(np.abs(x)))
    out=f.emit(key,x,words)
    acc=np.cumsum(out*out)
    timing=np.searchsorted(acc,acc[-1]*np.array([.05,.5,.90]))/48
    timings[key]=[round(level(out),2),*[round(t,1) for t in timing]]
    assert np.all(np.isfinite(out)) and len(out)/R < .55


def shoe(sound, i, run):
    k=i+10*int(run)
    scale=1.085 if run else 1.
    speed=scale*[.987,1.008,1.019,.98,1.023,.99,1.013,1.001,.991,1.016][i]
    length=.329 if run else .375
    if sound in ('stone','wood','grit'):
        weight=contact(683659,leather,k,61,4790,speed,length)
    if sound=='stone':
        barefoot=contact(170506,tile,k,84,10750,speed,length)
        return blend(barefoot,weight,-5.75,.004)
    if sound=='wood':
        board=contact(582202,planks,k,58,10500,speed,length)
        return blend(board,weight,-6.4,.01)
    if sound=='soft':
        mat=contact(150444,carpet,k,70,9700,speed,length)
        # A textile floor carries less high frequency energy at the
        # contact. Keep the rub that follows as the weight comes off.
        sole=contact(613723,rubber,k,103,5400,speed,length)
        return blend(mat,sole,-5.9,.041)
    if sound=='grit':
        sole=contact(546827,hard,k,72,10450,speed,length)
        grit=contact(530589,gravel,k,193,10800,speed,.256)
        return blend(blend(sole,weight,-6.6,.003),grit,-7.8,.043)
    if sound=='metal':
        plate=contact(749711,iron,k,96,12600,speed,length)
        return blend(plate,contact(170506,tile,k+5,116,8980,speed,length),-7.5,.006)
    raise ValueError(sound)


for sound,target in [('stone',-24.6),('wood',-24.4),('soft',-26.15),('grit',-24.6),('metal',-24.35)]:
    for run,count in [(False,10),(True,4)]:
        for i in range(count):
            key='st_'+sound+('_run' if run else '')+str(i)
            finish(key,shoe(sound,i,run),target+variation[i]+(1.15 if run else 0),
                   ('Running' if run else 'Walking')+' on '+sound+', complete recorded shoe contact.')

for i in range(10):
    # A wider, heavier heel and a delayed hard edge distinguish boots.
    # Movement of the keys remains attached to the actual guard in space.
    scale=[.96,.984,.938,.977,.95][i%5]
    heel=contact(554380,concrete,i,67,11300,scale,.357)
    edge=contact(485421,coat,i,158,12000,scale,.349)
    tread=contact(683659,leather,i+7,65,5330,scale,.379)
    x=blend(blend(heel,tread,-2.4,.016),edge,-5.8,.060+.006*(i%4))
    finish('boot'+str(i),x,-22.9+variation[i],'Patrol boot, hard heel into the tread and a trailing sole edge.')

for i in range(8):
    hard_step=contact(545543,[388,969,1528,2111,2823,3485,4095,4710],i,103,10560,1.01)
    x=blend(hard_step,contact(170506,tile,i+8,95,9310,1.025),-3.7,.007)
    finish('step'+str(i) if i<5 else 'step0_var'+str(i-4),x,-24.8+variation[i],
           'A second walker in lighter shoes, heel and sole on a hard floor.')

# The short hiss as water is pressed out of a tread. Keep it separate
# from the impact, and even: a sharp crackle in here reads as a second footstep.
# A damp sole landing on dry stone still sounds like stone.
for i,mark in enumerate([960,1653,3288,3935,4922,11520]):
    x=contact(338106,[mark],0,970,9170,1.02,.199)
    finish('sole_film'+str(i),.12*np.tanh(x/.12),-32.65+variation[i],
           'Thin film of water leaving a sole on dry ground.')
for i,mark in enumerate([1884,3914,5994,8194,10194,12694]):
    x=contact(253735,[mark],0,714,11200,.99,.227)
    finish('sole_grate'+str(i),.12*np.tanh(x/.12),-32.95+variation[i],
           'Wet sole releasing against an iron walkway.')

for tag in ['st_stone','st_grit','st_metal','st_soft','st_wood','boot']:
    rows=[q['audio']/32768 for q in f.items if q['id'].startswith(tag) and q['id'][len(tag):].isdigit()]
    assert len(rows)==10
    mix=canvas(5.6,*[(i*.47+.12+(i%2)*.024,a) for i,a in enumerate(rows)])
    write(f.work/(tag+'-walk.wav'),R,np.rint(mix*32767).astype('<i2'))
    print(tag, np.median([timings[tag+str(i)] for i in range(10)],axis=0))

f.finish(extra=81)
