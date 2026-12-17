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
                target=[]
                for n,(_,ref,_),gear,other in zip(names,slots,weapons,team['bases']['hidden']):
                    if ref:
                        target.append(gear)
                    elif n=='米提亚':
                        target.append(('凝雪沉心',5))
                    elif n=='安娜丝塔夏' and names[0]!=n:
                        target.append(('柔风游弦',5))
                    else:
                        target.append((other['name'],other['refine']))
                if mode=='visible' and weapons!=target: continue
                out.append((mode,g['gold'], names, slots, vals[8], weapons, axis, team['sets'],target))
            a.end()
    assert len(c)==d['channelCount'] and len(curves)==d['curveCount']
    return out


def packed(items):
    kits, rows, lookup = [], [], {}
    for (ids,codes,sets), (gold,dps,weapons,axis,estimated) in items:
        equipment=tuple(w+' 精'+str(rank) for w,rank in weapons)
        entry=(ids,equipment,sets,axis)
        if estimated is not None: entry+= (estimated,)
        if entry not in lookup:
            lookup[entry]=len(kits)
            kits.append(entry)
        rows.append([gold,dps,lookup[entry],*codes])
    rows.sort(key=lambda row:(row[0],-row[1]))
    return {'kits':kits,'rows':rows}

def encode(data):
    return (json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf8')

def generate():
    signatures=['秘星典谕','银昼','白湖冬羽','春潮','超越之匙']
    original, targets, direct = {}, {}, {}
    for role in VERSIONS:
        for mode,gold,names,slots,dps,weapons,axis,sets,target in calculation(role):
            ids=tuple(NAMES.index(n) for n in names)
            codes=tuple(c*10+r for c,r,_ in slots)
            key=(ids,codes,tuple(sets))
            for i,(w,ref),(_,r,_) in zip(ids,weapons,slots):
                if r: assert w==signatures[i] and ref==r
            if mode=='hidden':
                assert key not in original
                original[key]=(gold,dps,weapons,axis,None)
                targets[key]=target
            if weapons==target:
                direct.setdefault(key,(gold,dps,weapons,axis,False))
    legacy=packed(original.items())
    # Paired calculations use the immutable IDs (positions) in the version 1.0 export.
    assert hashlib.sha256(encode(legacy)).hexdigest()=='ebcc2fefe4859b48f5d1b247492139fc1663cc57faccc8f22782ac9dc88f2dc2'
    ordered=sorted(original,key=lambda k:(original[k][0],-original[k][1]))
    pairs={}
    for line in Path('paired.ndjson').read_text(encoding='utf8').splitlines():
        i,old,new,projected=json.loads(line)
        assert i not in pairs and min(old,new,projected)>0
        pairs[i]=(old,new,projected)
    rows={}
    errors=[]
    for idx,key in enumerate(ordered):
        gold,dps,_,axis,_=original[key]
        if idx in pairs:
            old,new,projected=pairs[idx]
            # Only the export was rounded. The projected figure used the full-precision ratio.
            assert abs(dps*new/old-projected)<5
        if key in direct:
            rows[key]=direct[key]
            if idx in pairs: errors.append(abs(projected/direct[key][1]-1))
        else:
            assert idx in pairs, idx
            rows[key]=(gold,projected,targets[key],axis,True)
    rows.update(direct)
    assert len(rows)==24857 and len(direct)==9733
    assert len(errors)==150
    print('R5 lookup validation',len(errors),'mean',sum(errors)/len(errors),'max',max(errors))
    data=packed(rows.items())
    Path('data.json').write_bytes(encode(data))
    print(len(rows),'unique records,',len(direct),'direct matches,',len(rows)-len(direct),'estimates')
if __name__=='__main__':generate()
