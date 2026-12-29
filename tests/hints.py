#!/usr/bin/env python3
"""A hint comes once, and again only when you are stuck.   python3 tests/hints.py RUN [RUN..]
RUN is a folder from soundcheck/record-main.sh played by the driver, which knows the way and is never stuck, so no line that
explains a control or tells you what to do next may be heard twice in it, in any chapter.
A player who stands still at every place that waits for them has to be told something, every time:
    EXTRA=STILL=1 bash pass8/replay.sh NAME   and then   python3 tests/hints.py --still REPLAYFOLDER"""
import json,re,subprocess,sys
from pathlib import Path
R=Path(__file__).resolve().parents[1];src=(R/'data.js').read_text()+(R/'game.js').read_text();still='--still' in sys.argv;runs=[a for a in sys.argv[1:] if a!='--still']
L=json.loads((R/'pass11/lines.json').read_text());later=set(re.search(r'const LATER=new Set\(`(.*?)`',src,re.S)[1].split())
# Who says each line, as the game itself has it.
JS="const fs=require('fs'),vm=require('vm'),c={console,navigator:{},document:{}};c.window=c;c.PB={};vm.createContext(c);vm.runInContext(fs.readFileSync('data.js','utf8'),c);const o={};for(const t of Object.values(c.PB))if(t&&typeof t==='object'&&!Array.isArray(t))for(const [k,v] of Object.entries(t))if(Array.isArray(v)&&typeof v[0]==='string'&&typeof v[1]==='string')o[k]=v[0];console.log(JSON.stringify(o))"
who={**json.loads(subprocess.run(['node','-e',JS],cwd=R,capture_output=True,text=True,check=True).stdout),**{k:v[0] for k,v in L.items()}}
# Ways to go, what is within reach, and the choice in front of you are answers to where you are, not hints.
ANSWER=re.compile(r'^(sy_)?(h[lrbf]|.*near.*|nb_use|cal_.*|n5o_.*|no_survey.*|.*_prompt|.*Choice|.*Offer|pz|x0|c\d|op_title|.*_again|.*wrong.*)$')
bad=0;count=0
if still:
    for run in runs:
        for f in sorted(Path(run).glob('[0-9]*.json')):
            for x in json.loads(f.read_text())['r'].get('stood') or []:
                if 'end' not in x:continue
                count+=1
                if x['said'] in('(SILENT)','(nothing)'):bad+=1;print('FAIL',x['k'],'said nothing in',x['end'],'s')
    print('PASS' if count and not bad else 'FAIL',count,'places stood still in,',bad,'said nothing');sys.exit(bool(bad or not count))
for run in runs:
    for f in sorted(Path(run).glob('log-[0-9]*.jsonl'),key=lambda p:int(p.stem[4:])):
        said={}
        for l in f.read_text().splitlines():
            r=json.loads(l)
            if r[1]!='MODE' and r[1].startswith('v_'):said.setdefault(r[1][2:],[]).append(r[0])
        for k,t in said.items():
            if not(who.get(k)=='sys' or k in later or k.startswith('sy_')) or ANSWER.match(k):continue
            count+=1;gaps=[b-a for a,b in zip(t,t[1:])]
            if gaps:bad+=1;print('FAIL',run.split('/')[-1],'chapter',f.stem[4:],k,'heard at',[round(x) for x in t],(L.get(k)or['',''])[1])
print('PASS' if not bad else 'FAIL',count,'hints heard,',bad,'repeated when nobody was stuck');sys.exit(bool(bad))
