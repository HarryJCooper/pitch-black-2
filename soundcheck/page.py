"""Draws the sound report as one page that works by itself. python3 soundcheck/page.py report.json [more.json] --out report.html"""
import json,sys
from pathlib import Path
from html import escape as h
KIND={'brrr':'flutter','space':'Where am I?','size':'How big is it?','side':'Left and right','words':'Can you hear the words?','cue':'Can you hear what matters?','pace':'Pace','voice':'Voices'}
mm=lambda s:f'{int(s//60)}:{int(s%60):02}'
CSS='''
:root{color-scheme:light dark;--bg:light-dark(#fff,#0c0c0d);--ink:light-dark(#111,#f1f1ef);--soft:light-dark(#5b5b5b,#a5a5a2);--line:light-dark(#dcdcda,#2e2e30);--talk:light-dark(#f47230,#e76624);--do:light-dark(#257de0,#338ced);--rest:light-dark(#e6e6e3,#29292b);--hot:light-dark(#b3261e,#ff8a80)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
main{max-width:1120px;margin:auto;padding:28px 18px 80px}h1,h2,h3{font-family:"Space Grotesk",Inter,sans-serif;line-height:1.1;margin:0}h1{font-size:clamp(30px,6vw,48px)}h2{font-size:30px;margin-top:72px;padding-top:20px;border-top:3px solid var(--ink)}h3{font-size:19px;margin:34px 0 8px}
p{max-width:68ch;margin:10px 0}.soft{color:var(--soft)}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums}th{font-weight:600;text-align:left;color:var(--soft);vertical-align:bottom}td,th{padding:7px 12px 7px 0;border-bottom:1px solid var(--line)}td.n,th.n{text-align:right}
.big{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px;margin:20px 0}.big b{display:block;font:700 34px/1.1 "Space Grotesk",sans-serif}.bad{color:var(--hot);font-weight:600}
.row{display:grid;grid-template-columns:minmax(0,11em) minmax(0,1fr);gap:10px;align-items:center;margin:3px 0;font-size:14px}.row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}canvas{display:block;height:18px}
.key{display:flex;flex-wrap:wrap;gap:16px;font-size:14px;margin:8px 0 12px}.key i{display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-1px}
.lr{position:relative;height:18px;background:linear-gradient(var(--ink),var(--ink)) center/1px 100% no-repeat}.lr i{position:absolute;top:4px;height:10px;background:var(--do)}
.map{border-collapse:separate;border-spacing:2px;width:auto;font-size:13px}.map td{border:0;padding:0;width:30px;min-width:30px;height:26px;text-align:center}.map th{border:0;padding:0 8px 0 0;white-space:nowrap;font-weight:400;color:var(--ink)}
ol{padding-left:22px}li{margin:7px 0;max-width:80ch}details summary{cursor:pointer;padding:12px 0;font-weight:600}a{color:inherit}nav{display:flex;flex-wrap:wrap;gap:8px 18px;margin:18px 0}
@media(max-width:600px){.row{grid-template-columns:minmax(0,7.4em) minmax(0,1fr)}td,th{padding-right:9px}}'''
def build(R,k):
    P=R['places'];o=[f"<section aria-labelledby=b{k}><h2 id=b{k}>{h(R['name'])}</h2>"]
    if R.get('note'):o.append(f"<p>{h(R['note'])}</p>")
    big=[(f"{R['told']:.0%}",f"of 4-second clips without speech matched to the right place (guessing: {R['chance']:.0%})")]
    if R['lean'] is not None and R['talk']>.03:big+=[('centred' if abs(R['lean'])<1 else f"{abs(R['lean']):.1f} dB {'right' if R['lean']>0 else 'left'}",f"average position of voices: {R['left']:.0%} far left, {R['right']:.0%} far right"),(f"{R['talk']:.0%}","of the time somebody is talking"),(f"{R['buried']} of {R['spoken']}","stretches of speech hard to hear")]
    o.append('<div class=big>'+''.join(f'<div><b>{a}</b>{b}</div>' for a,b in big)+'</div>')
    F=R['fixes'];li=lambda f:f"<li><strong>{h(f['where'])}</strong> ({h(KIND[f['kind']])}) {h(f['say'])}</li>"
    o.append(f"<h3>Fix first</h3><ol>{''.join(map(li,F[:8]))}</ol>"+(f"<details><summary>All {len(F)} findings</summary><ol start=9>{''.join(map(li,F[8:]))}</ol></details>" if len(F)>8 else '') if F else '<p>Nothing to fix by these checks.</p>')
    o.append('<h3>Pace</h3><div class=key><span><i style="background:var(--talk)"></i>talk</span><span><i style="background:var(--do)"></i>something happening</span><span><i style="background:var(--rest)"></i>background only</span></div>')
    M=max(p['secs'] for p in P)
    for p in P:o.append(f"<div class=row><span title=\"{h(p['name'])}\">{h(p['name'])}</span><canvas style=\"width:{p['secs']/M*100:.1f}%\" data-s={p['strip']} role=img aria-label=\"{p['talk']:.0%} talk, {mm(p['secs'])} long\"></canvas></div>")
    if any(p['voice'] and p['voice']['secs']>5 for p in P):
        o.append('<h3>Where voices sit</h3><p class=soft>The line is the middle of your head. Each bar runs to the average position; the edge is 12 dB, close to one ear only.</p>')
        for p in P:
            v=p['voice']
            if v and v['secs']>5:w=min(12,abs(v['mean']))/12*50;o.append(f"<div class=row><span>{h(p['name'])}</span><div class=lr role=img aria-label=\"{abs(v['mean']):.1f} dB {'right' if v['mean']>0 else 'left'}\" title=\"{v['mean']:+.1f} dB, far left {v['left']:.0%}, far right {v['right']:.0%}\"><i style=\"width:{w:.1f}%;{'left:50%' if v['mean']>0 else f'left:{50-w:.1f}%'}\"></i></div></div>")
    o.append('<h3>Every place</h3><div class=scroll><table><thead><tr><th>Place<th class=n>Rings, seconds<th>Sounds like<th class=n>Recognised<th>Taken for<th class=n>Talk<th class=n>Longest talk<th class=n>Longest free</tr></thead><tbody>')
    pc=lambda v:'too short' if v is None else f'{v:.0%}'
    for p in P:o.append(f"<tr><td>{h(p['name'])}<td class=n>{'?' if p['rings'] is None else 'under 0.7' if p['rings']<.7 else p['rings']}<td>{h(p['size'])}<td class=\"n{' bad' if p['right'] is not None and p['right']<.5 else ''}\">{pc(p['right'])}<td>{h(p['takenfor'] or '')}<td class=n>{p['talk']:.0%}<td class=n>{p['longest'][1]-p['longest'][0]} s<td class=n>{p['free']} s")
    o.append('</tbody></table></div>')
    if len(P)<=24:
        o.append('<details><summary>How alike any two places are</summary><p class=soft>In steps an ear can just tell. Under 2 is nearly the same place; darker means more alike.</p><div class=scroll><table class=map><tbody>')
        for i,p in enumerate(P):o.append(f"<tr><th scope=row>{i+1}. {h(p['name'])}</th>"+''.join(f"<td style=\"background:color-mix(in oklab,var(--do) {max(0,min(100,(7-R['steps'][i][j])/5.5*100)):.0f}%,var(--bg));color:{'#fff' if R['steps'][i][j]<4 else 'inherit'}\" title=\"{h(p['name'])} and {h(P[j]['name'])}\">{R['steps'][i][j]:.1f}</td>" for j in range(i))+f'<td class=soft>{i+1}</td></tr>')
        o.append('</tbody></table></div></details>')
    V=R.get('voices')
    if V:
        o.append('<h3>Voices</h3><div class=scroll><table><thead><tr><th>Character<th class=n>Lines<th class=n>Natural, 1 to 5<th class=n>Words not caught</tr></thead><tbody>'+''.join(f"<tr><td>{h(p['who'])}<td class=n>{p['lines']}<td class=n>{p['natural']:.1f}<td class=n>{p['missed']:.0%}" for p in V['people'] if p['lines']>1)+'</tbody></table></div>')
        a=[x for x in V['alike'] if x[2]>=V.get('same',.75)]
        o.append('<p>'+('Could be taken for the same person: '+', '.join(f'{h(x[0])} and {h(x[1])}' for x in a)+'.' if a else 'No two characters sound like the same person.')+'</p>')
        w=[x for x in V['lines'] if x['missed']>=.4 or x['natural']<3][:14]
        if w:o.append('<details><summary>Lines to listen to again</summary><ul>'+''.join(f"<li>{h(x['who'])}, <em>{h(x['text'])}</em> Natural {x['natural']:.1f}"+(f", heard as “{h(x['heard'])}”" if x['missed']>=.4 else '')+'</li>' for x in w)+'</ul></details>')
    return ''.join(o)+'</section>'
def page(R,title='Sound report',intro='',tail=''):
    return f'''<!DOCTYPE html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>{h(title)}</title><meta name="claude:search" content="Measured report on how a sound-only game sounds: whether places can be told apart, how big they seem, whether voices sit in the middle, whether words and warnings can be heard, and how talk and play are paced. Lists what to fix first.">
<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Space+Grotesk:wght@700&display=swap"><style>{CSS}</style></head><body><main><h1>{h(title)}</h1>{intro}
{'<nav aria-label=Builds>'+''.join(f'<a href="#b{k}">{h(r["name"])}</a>' for k,r in enumerate(R))+'</nav>' if len(R)>1 else ''}{''.join(build(r,k) for k,r in enumerate(R))}{tail}</main><script>{{
const css=n=>getComputedStyle(document.body).getPropertyValue(n),probe=document.createElement('i');document.body.append(probe);const col=n=>{{probe.style.color='var('+n+')';return getComputedStyle(probe).color;}};
const draw=()=>{{const C=[col('--rest'),col('--do'),col('--talk')];for(const c of document.querySelectorAll('canvas[data-s]')){{const s=c.dataset.s,w=Math.max(1,Math.round(c.clientWidth*devicePixelRatio));c.width=w;c.height=18;const g=c.getContext('2d');for(let i=0;i<s.length;i++){{g.fillStyle=C[s[i]];const a=Math.floor(i/s.length*w);g.fillRect(a,0,Math.ceil((i+1)/s.length*w)-a,18);}}}}}};
draw();new ResizeObserver(draw).observe(document.querySelector('main'));new MutationObserver(draw).observe(document.documentElement,{{attributes:true}});matchMedia('(prefers-color-scheme: dark)').addEventListener('change',draw);
}}</script></body></html>'''
if __name__=='__main__':
    a=sys.argv[1:];out='report.html'
    if '--out' in a:i=a.index('--out');out=a[i+1];del a[i:i+2]
    Path(out).write_text(page([r for f in a for r in json.loads(Path(f).read_text())]))
