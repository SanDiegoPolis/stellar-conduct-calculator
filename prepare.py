"""Export Gensri's public 7.3 candidate curves, at 34 substat rolls, without Yae Miko."""
import hashlib
from pathlib import Path
import json
import sys
import urllib.request

VERSIONS = {'mitia':'25e9b1dc7a1c32d6','anastasya':'8b98731eeb994b09','sandrone':'f05b1031b19147cb'}
NAMES = ['米提亚','安娜丝塔夏','奥黛塔','达妮卡','桑多涅','瓦列里','砂糖','阿罗夏']
def get(role):
    url = f'https://gensri.wiki/data/dt-{role}7.3.0-01/data/calculations.json?v={VERSIONS[role]}'
    if len(sys.argv)>1:
        buf=(Path(sys.argv[1])/(role+'.json')).read_bytes()
    else:
        with urllib.request.urlopen(url,timeout=40) as f:
            buf=f.read()
    data=json.loads(buf)
    assert data['format']=='gensri-candidates/1'
    assert data['meta']['version']=='V7.3.0' and data['meta']['rollMin']==26 and data['meta']['rollMax']==40
    return data

# Varints, differential prediction and share streams follow the published candidates/1 format.
import base64
class Stream:
    def __init__(self,s):
        self.it=iter(base64.b64decode(s))
    def n(self):
        a=0
        i=0
        while True:
            b=next(self.it)
            a+=(b%128)<<i
            if b<128: return a
            i+=7
    def z(self):
        a=self.n()
        return (a>>1)^-(a%2)
    def end(self):
        assert next(self.it,None) is None
def calculation(role):
    d=get(role)
    c=[]; curves=[]; out=[]
    ignore={i for i,t in enumerate(d['meta']['teams']) if any('八重' in name for name in t['members'])}
    for g in d['golds']:
        a=Stream(g['channels'])
        for _ in range(a.n()):
            v=a.n()
            seq=[v]
            for i in range(14):
                if i%8==0: mask=next(a.it)
                if mask & (1<<(i%8)): v+=a.z()
                seq.append(v)
            c.append(seq)
        a.end()
        a=Stream(g['curves'])
        for _ in range(a.n()):
            t=a.n()
            p=curves[-((t+1)//2)][0] if t else [0]*15
            x=p[0]+a.z()
            scaled=t and t%2==0
            prev=x if scaled else p[0]
            seq=[x]
            for b in p[1:]:
                n=int(b*x/p[0]+0.5) if scaled else b
                seq.append(seq[-1]+n-prev+a.z())
                prev=n
            curves.append((seq,[c[a.n()] for _ in range(a.n())]))
        a.end()
        if g['gold']>35: continue
        for mode,s in g['modes'].items():
            if mode!='hidden':continue
            a=Stream(s)
            for _ in range(a.n()):
                ti=a.n()
                assert ti%2==int(role=='sandrone')
                team=d['meta']['teams'][ti//2]
                slots=[d['slots'][a.n()] for m in team['members']]
                vals,parts=curves[a.n()]
                axis=''
                if ti%2:
                    shortvals,shortparts=curves[a.n()]
                    flag=int.from_bytes(bytes([next(a.it),next(a.it)]),'little')
                    assert all(((flag>>j)&1)==int(vals[j]>=shortvals[j]) or vals[j]==shortvals[j] for j in range(15))
                    if flag & 256: axis='L'
                    else: axis='S'; parts=shortparts
                    vals=[max(x,y) for x,y in zip(vals,shortvals)]
                if ti//2 in ignore: continue
                names=team['members']
                bases=team['bases'][mode]
                weapons=[(w['name'],w['refine']) if not slot[1] else (d['meta']['signatures'][nm]['name'],slot[1]) for w,slot,nm in zip(bases,slots,names)]
                assert g['gold']==sum(s[0]+1+s[1] for n,s in zip(names,slots) if n not in d['meta']['freeCharacters'])
                # Silver Daylight is not present on the support sheet. Never relabel Elegy as her signature.
                if any(name=='终末嗟叹之诗' for name,refine in weapons): continue
                out.append((g['gold'], names, slots, vals[8], weapons, axis, team['sets']))
            a.end()
    assert len(c)==d['channelCount'] and len(curves)==d['curveCount']
    return out

def generate():
    loadouts=[]
    rows=[]
    signatures=['秘星典谕','银昼','白湖冬羽','春潮','超越之匙']
    for role in VERSIONS:
        for gold,names,slots,dps,weapons,axis,sets in calculation(role):
            ids=[NAMES.index(n) for n in names]
            equipment=[]
            for i,(wc,ref),(_,r,_) in zip(ids,weapons,slots):
                if r: assert wc==signatures[i] and ref==r
                equipment.append(wc+' 精'+str(ref))
            entry=[ids,equipment,sets,axis]
            if entry not in loadouts:loadouts.append(entry)
            rows.append([gold,dps,loadouts.index(entry),*[c*10+r for c,r,_ in slots]])
    rows.sort(key=lambda x:(x[0],-x[1]))
    assert len(rows)==23768 and len(set(tuple(r) for r in rows))==len(rows)
    data={'kits':loadouts,'rows':rows}
    Path('data.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    print(len(rows),'unique records,',len(loadouts),'loadouts, SHA256',hashlib.sha256(Path('data.json').read_bytes()).hexdigest())

if __name__=='__main__':generate()
